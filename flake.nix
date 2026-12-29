{
  description = "Brother PT-D610BT USB and Bluetooth smoke tests for nix-darwin";
  inputs.nixpkgs.url = "github:NixOS/nixpkgs/0c39f3b5a9a234421d4ad43ab9c7cf64840172d0";

  outputs = { nixpkgs, ... }: {
    packages = nixpkgs.lib.genAttrs [ "aarch64-darwin" "x86_64-darwin" ] (system:
      let
        pkgs = nixpkgs.legacyPackages.${system};
        fixture = pkgs.runCommand "ptouch-label.bin" {
          nativeBuildInputs = [ (pkgs.python3.withPackages (ps: [ ps.pillow ])) ];
        } ''
          python3 ${./bluetooth.py} ${./test-label.png} > "$out"
        '';
        driver = pkgs.ptouch-print.overrideAttrs (old: {
          # Darwin lacks GNU argp. Restrict USB discovery to the D610BT
          # and propagate raster errors that upstream otherwise ignores.
          postPatch = ''
            substituteInPlace src/libptouch.c \
              --replace-fail 'if ((desc.idVendor ==' 'if (desc.idProduct == 0x20e1 && (desc.idVendor =='
            substituteInPlace src/ptouch-print.c \
              --replace-fail 'print_img(ptdev, out, arguments.chain, arguments.precut);' \
                'if (print_img(ptdev, out, arguments.chain, arguments.precut) != 0) return 2;'
          '';
          buildInputs = old.buildInputs ++ [ pkgs.argp-standalone ];
        });
      in rec {
        inherit driver;
        site = pkgs.runCommand "ptouch-site" {} ''
          mkdir -p "$out"
          cp ${./web}/* "$out/"
          cp ${./test-label.png} "$out/test-label.png"
          cp ${fixture} "$out/label.bin"
        '';
        static = pkgs.writeShellApplication {
          name = "ptouch-static";
          text = ''
            exec ${pkgs.python3}/bin/python3 -m http.server 8611 --bind 127.0.0.1 --directory ${site}
          '';
        };
        web = pkgs.writeShellApplication {
          name = "ptouch-web";
          runtimeInputs = [ pkgs.blueutil bluetooth ];
          text = ''
            exec ${pkgs.python3}/bin/python3 ${./serve.py} ${site}
          '';
        };
        wake = pkgs.writeShellApplication {
          name = "ptouch-wake";
          runtimeInputs = [ pkgs.blueutil pkgs.jq ];
          text = ''
            address=$(blueutil --format json --paired | jq -er '
              [.[] | select(.name // "" | test("^PT-D610BT[0-9]*$"))] |
              if length == 1 then .[0].address else error("Expected one paired PT-D610BT") end')
            echo "Click Connect in Chrome within 15 seconds."
            for _ in {1..15}; do
              blueutil --connect "$address"
              sleep 1
            done
          '';
        };
        pair = pkgs.writeShellApplication {
          name = "ptouch-pair";
          runtimeInputs = [ pkgs.blueutil pkgs.jq pkgs.coreutils ];
          text = ''
            filter='[.[] | select(.name // "" | test("^PT-D610BT[0-9]*$"))]'
            devices=$(blueutil --format json --paired | jq "$filter")
            if [[ $(jq length <<< "$devices") != 0 ]]; then
              echo "A D610BT is already paired."
              exit 0
            fi
            echo "Searching for a PT-D610BT..."
            devices=$(blueutil --format json --inquiry 8 | jq "$filter")
            if [[ $(jq length <<< "$devices") != 1 ]]; then
              echo "Expected exactly one nearby PT-D610BT." >&2
              exit 1
            fi
            address=$(jq -r '.[0].address' <<< "$devices")
            name=$(jq -r '.[0].name' <<< "$devices")
            blueutil --pair "$address" || echo "Checking macOS pairing state..."
            paired() { blueutil --format json --info "$address" | jq -e '.paired' >/dev/null; }
            if ! paired && [[ -c "/dev/cu.$name" ]]; then
              echo "Opening the serial port for macOS pairing. Confirm matching codes if prompted."
              timeout 35 head -c 1 "/dev/cu.$name" >/dev/null &
              reader=$!
              for _ in {1..30}; do
                if paired; then break; fi
                sleep 1
              done
              kill "$reader" 2>/dev/null || true
              wait "$reader" || true
            fi
            paired || { echo "Pairing incomplete" >&2; exit 1; }
            echo "$name paired."
          '';
        };
        bluetooth = pkgs.stdenv.mkDerivation {
          name = "ptouch-bluetooth";
          dontUnpack = true;
          buildPhase = ''
            clang -DLABEL_PATH=\"$out/label.bin\" -fobjc-arc -framework Foundation -framework IOBluetooth ${./bluetooth.m} -o probe
          '';
          installPhase = ''
            mkdir -p "$out/bin"
            cp ${fixture} "$out/label.bin"
            cp probe "$out/bin/ptouch-bluetooth"
          '';
          meta.mainProgram = "ptouch-bluetooth";
        };
        default = pkgs.writeShellApplication {
          name = "ptouch-test";
          runtimeInputs = [ driver ];
          text = ''
            export LC_ALL=C
            case "$*" in
              ""|info) exec ptouch-print --info ;;
              print)
                status=$(ptouch-print --info)
                echo "$status"
                if [[ "$status" != *"error = 0x0000"* ||
                      "$status" != *"maximum printing width for this tape is 128px"* ]]; then
                  echo "Check printer status and load 24 mm tape for this fixture." >&2
                  exit 1
                fi
                exec ptouch-print --copies 1 --image ${./test-label.png}
                ;;
              *) echo "Usage: nix run . -- [info|print]" >&2; exit 2 ;;
            esac
          '';
        };
      });
  };
}

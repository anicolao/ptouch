// PT-D610BT Bluetooth Classic test. No USB transport or automatic resends.
#import <IOBluetooth/IOBluetooth.h>
#import <Foundation/Foundation.h>

@interface Receiver : NSObject <IOBluetoothRFCOMMChannelDelegate>
@property(nonatomic, strong) NSMutableData *buffer;
@end

@implementation Receiver
- (void)rfcommChannelData:(IOBluetoothRFCOMMChannel *)channel
                     data:(void *)data length:(size_t)length {
    [self.buffer appendBytes:data length:length];
}

- (BOOL)waitForStatus:(uint8_t)expected seconds:(double)seconds {
    NSDate *deadline = [NSDate dateWithTimeIntervalSinceNow:seconds];
    while (deadline.timeIntervalSinceNow > 0) {
        if (self.buffer.length < 32) {
            [[NSRunLoop currentRunLoop] runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.05]];
            continue;
        }
        uint8_t s[32];
        [self.buffer getBytes:s length:32];
        [self.buffer replaceBytesInRange:NSMakeRange(0, 32) withBytes:NULL length:0];
        if (memcmp(s, "\x80\x20\x42\x30\x7c", 5)) {
            fprintf(stderr, "Unexpected printer response\n");
            return NO;
        }
        printf("PT-D610BT: %u mm, media %02x, status %02x, errors %02x%02x\n",
               s[10], s[11], s[18], s[8], s[9]);
        if (s[8] || s[9] || s[18] == 2) return NO;
        if (s[18] == expected) {
            if (expected == 0 && (s[10] != 24 || s[11] != 1 || s[19])) {
                fprintf(stderr, "Expected an idle printer with 24 mm laminated tape\n");
                return NO;
            }
            return YES;
        }
    }
    if (expected == 1) {
        puts("Sent over Bluetooth. Completion unconfirmed. Check the label before retrying.");
        return YES;
    }
    fprintf(stderr, "Timed out waiting for printer status\n");
    return NO;
}
@end

static BOOL test(IOBluetoothRFCOMMChannel *channel, Receiver *receiver, NSData *job) {
    char query[] = "\x1biS";
    if ([channel writeSync:query length:3] || ![receiver waitForStatus:0 seconds:6]) return NO;
    if (!job) return YES;
    printf("Sending one label. Check output before retrying.\n");
    NSUInteger mtu = channel.getMTU;
    if (!mtu) return NO;
    for (NSUInteger pos = 0; pos < job.length; pos += mtu) {
        UInt16 count = MIN(mtu, job.length - pos);
        if ([channel writeSync:(uint8_t *)job.bytes + pos length:count]) {
            fprintf(stderr, "Bluetooth write failed\n");
            return NO;
        }
    }
    // The D610BT printed and cut the fixture without a completion packet.
    return [receiver waitForStatus:1 seconds:6];
}

int main(int argc, char **argv) {
    @autoreleasepool {
        setlinebuf(stdout);
        NSData *job = nil;
        if (argc == 2 && !strcmp(argv[1], "print")) {
            job = [NSData dataWithContentsOfFile:@LABEL_PATH];
            if (!job.length) return 1;
        } else if (argc != 1 && !(argc == 2 && !strcmp(argv[1], "info"))) {
            fprintf(stderr, "Usage: nix run .#bluetooth -- [info|print]\n");
            return 2;
        }
        IOBluetoothDevice *printer = nil;
        for (IOBluetoothDevice *device in [IOBluetoothDevice pairedDevices]) {
            if (![device.name hasPrefix:@"PT-D610BT"]) continue;
            if (printer) {
                fprintf(stderr, "Multiple D610BT printers paired\n");
                return 1;
            }
            printer = device;
        }
        BluetoothRFCOMMChannelID cid = 0;
        IOBluetoothSDPUUID *spp = [IOBluetoothSDPUUID uuid16:0x1101];
        IOBluetoothSDPServiceRecord *service = [printer getServiceRecordForUUID:spp];
        if (!service || [service getRFCOMMChannelID:&cid]) {
            fprintf(stderr, "No paired D610BT serial service. Try nix run .#pair\n");
            return 1;
        }
        printf("Bluetooth %s, RFCOMM channel %u\n", printer.name.UTF8String, cid);
        Receiver *receiver = [Receiver new];
        receiver.buffer = [NSMutableData data];
        IOBluetoothRFCOMMChannel *channel = nil;
        if ([printer openRFCOMMChannelSync:&channel withChannelID:cid delegate:receiver]) {
            fprintf(stderr, "Could not open Bluetooth channel\n");
            return 1;
        }
        BOOL ok = test(channel, receiver, job);
        [channel closeChannel];
        return ok ? 0 : 1;
    }
}

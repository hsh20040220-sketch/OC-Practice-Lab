#import <Foundation/Foundation.h>
#import <dispatch/dispatch.h>
#import <sys/resource.h>
#import <stdatomic.h>
#import <pthread.h>

static double zero, wall;
static _Atomic int logs;
static _Atomic int lastLog;
static int elapsedMs(void) {
    return (int)((NSProcessInfo.processInfo.systemUptime-zero) * 1000.0);
}
static void emit(NSString *type, NSString *message) {
    @synchronized (NSProcessInfo.processInfo) {
        if (message.length > 3000) message = [[message substringToIndex:3000] stringByAppendingString:@"…"];
        uint64_t thread = 0;
        pthread_threadid_np(NULL, &thread);
        NSDictionary *event=@{@"wall":@(wall), @"ms":@(elapsedMs()), @"main":@(NSThread.isMainThread), @"thread":@(thread),
                              @"kind":type, @"value":message ?: @"(null)"};
        NSData *data=[NSJSONSerialization dataWithJSONObject:event options:0 error:nil];
        if(data){fwrite(data.bytes,1,data.length,stdout); fputc(10,stdout); fflush(stdout);}
        atomic_store(&lastLog,elapsedMs());
        if([type isEqual:@"log"] && atomic_fetch_add(&logs,1) >= 100) _Exit(65);
    }
}
static void LabPrint(NSString *format, ...) NS_FORMAT_FUNCTION(1,2);
static void LabPrint(NSString *format, ...) {
    va_list args;
    va_start(args,format);
    NSString *s=[[NSString alloc] initWithFormat:format arguments:args];
    va_end(args);
    emit(@"log",s);
}
#define NSLog(...) LabPrint(__VA_ARGS__)
static NSInteger SlowSquare(NSInteger n) {
    emit(@"square",@(n).stringValue);
    [NSThread sleepForTimeInterval:0.08];
    emit(@"calculated",@(n*n).stringValue);
    return n*n;
}
static SIGNATURE {
#line 1 "answer.m"
STUDENT_CODE
#line 1 "lab.m"
}
int main(int argc, const char *argv[]) {
    struct rlimit cpu={3,3},core={0,0},files={256*1024,256*1024};
    setrlimit(RLIMIT_CPU,&cpu);setrlimit(RLIMIT_CORE,&core);setrlimit(RLIMIT_FSIZE,&files);
    @autoreleasepool {
        [NSURLCache setSharedURLCache:[[NSURLCache alloc] initWithMemoryCapacity:0 diskCapacity:0 diskPath:nil]];
        NSString *input=[NSString stringWithUTF8String:argv[1]];
        NSString *base=[NSString stringWithUTF8String:argv[2]];
        NSURL *url=[NSURL URLWithString:[base stringByAppendingString:@"/value"]];
        NSURL *leftURL=[NSURL URLWithString:[base stringByAppendingString:@"/left"]];
        NSURL *rightURL=[NSURL URLWithString:[base stringByAppendingString:@"/right"]];
        NSURLRequest *request=[NSURLRequest requestWithURL:url cachePolicy:NSURLRequestReloadIgnoringLocalCacheData timeoutInterval:0.45];
        wall=NSDate.date.timeIntervalSince1970;
        zero=NSProcessInfo.processInfo.systemUptime;
        dispatch_async(dispatch_get_main_queue(), ^{
            emit(@"start",@"进入方法");
            CALL_STUDENT
            emit(@"returned",@"方法已返回");
            AFTER_RETURN
        });
        while (elapsedMs() < TIME_LIMIT) {
            @autoreleasepool {
                [NSRunLoop.mainRunLoop runUntilDate:[NSDate dateWithTimeIntervalSinceNow:0.012]];
                if (atomic_load(&logs)>=EXPECTED_COUNT && elapsedMs() - atomic_load(&lastLog)>120) break;
            }
        }
        emit(@"finish",@"");
    }
    return 0;
}

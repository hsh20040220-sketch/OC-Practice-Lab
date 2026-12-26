#import <Cocoa/Cocoa.h>
#import <WebKit/WebKit.h>
@interface Lab : NSObject <NSApplicationDelegate,WKScriptMessageHandler,WKNavigationDelegate>
@property(nonatomic,strong) NSWindow *window;
@property(nonatomic,strong) WKWebView *web;
@property(nonatomic,strong) NSURL *home;
@property(nonatomic,assign) BOOL busy;
@end
static NSMenu *menuWithName(NSMenu *bar, NSString *name){
    NSMenuItem *root=[NSMenuItem new];root.title=name;[bar addItem:root];
    NSMenu *m=[[NSMenu alloc]initWithTitle:name];root.submenu=m;return m;
}
static void item(NSMenu *m,NSString *s,SEL a,NSString *key){
    [m addItemWithTitle:s action:a keyEquivalent:key];
}
@implementation Lab
-(void)applicationDidFinishLaunching:(NSNotification *)note {
    NSMenu *bar=[NSMenu new];NSApp.mainMenu=bar;
    NSMenu *file=menuWithName(bar,@"OC 练习室");
    item(file,@"关于 OC 练习室",@selector(orderFrontStandardAboutPanel:),@"");
    [file addItem:NSMenuItem.separatorItem]; item(file,@"隐藏练习室",@selector(hide:),@"h");
    item(file,@"退出练习室",@selector(terminate:),@"q");
    NSMenu *edit=menuWithName(bar,@"编辑");
    item(edit,@"撤销",@selector(undo:),@"z");item(edit,@"重做",@selector(redo:),@"Z");
    [edit addItem:NSMenuItem.separatorItem];
    item(edit,@"剪切",@selector(cut:),@"x");item(edit,@"复制",@selector(copy:),@"c");
    item(edit,@"粘贴",@selector(paste:),@"v");item(edit,@"全选",@selector(selectAll:),@"a");
    NSMenu *win=menuWithName(bar,@"窗口");
    item(win,@"最小化",@selector(performMiniaturize:),@"m");item(win,@"关闭窗口",@selector(performClose:),@"w");NSApp.windowsMenu=win;
    NSRect rect=NSScreen.mainScreen.visibleFrame;
    NSWindowStyleMask mask=NSWindowStyleMaskTitled|NSWindowStyleMaskClosable|NSWindowStyleMaskMiniaturizable|NSWindowStyleMaskResizable;
    CGFloat w=MIN(1360,rect.size.width-40),h=MIN(890,rect.size.height-62);
    self.window=[[NSWindow alloc]initWithContentRect:NSMakeRect(0,0,w,h) styleMask:mask backing:NSBackingStoreBuffered defer:NO];
    self.window.title=@"OC 练习室";
    self.window.contentMinSize=NSMakeSize(890,560);
    self.window.releasedWhenClosed=NO;
    [self.window center];[self.window setFrameAutosaveName:@"PracticeWindow"];
    WKWebViewConfiguration *config=[WKWebViewConfiguration new];
    config.websiteDataStore=WKWebsiteDataStore.nonPersistentDataStore;
    [config.userContentController addScriptMessageHandler:self name:@"lab"];
    self.web=[[WKWebView alloc]initWithFrame:self.window.contentView.bounds configuration:config];
    self.web.navigationDelegate=self;
    self.web.autoresizingMask=NSViewWidthSizable|NSViewHeightSizable;
    self.window.contentView=self.web;
    NSURL *root=NSBundle.mainBundle.resourceURL;
    self.home=[root URLByAppendingPathComponent:@"index.html"];
    [self.web loadFileURL:self.home allowingReadAccessToURL:root];
    [self.window makeKeyAndOrderFront:nil];
    [NSApp activateIgnoringOtherApps:YES];
}
-(BOOL)applicationShouldTerminateAfterLastWindowClosed:(NSApplication *)app{return YES;}
-(void)webView:(WKWebView *)wv decidePolicyForNavigationAction:(WKNavigationAction *)a decisionHandler:(void (^)(WKNavigationActionPolicy))decision {
    decision(a.request.URL.isFileURL && [a.request.URL.path isEqual:self.home.path] ? WKNavigationActionPolicyAllow:WKNavigationActionPolicyCancel);
}
-(void)webViewWebContentProcessDidTerminate:(WKWebView *)wv{[wv reload];}
-(void)send:(NSDictionary *)message {
    NSData *d=[NSJSONSerialization dataWithJSONObject:message options:0 error:nil];
    NSString *s=[[NSString alloc] initWithData:d encoding:NSUTF8StringEncoding];
    [self.web evaluateJavaScript:[NSString stringWithFormat:@"window.receive(%@)",s] completionHandler:^(id output,NSError *err){
        if(err) NSLog(@"%@",err);
    }];
}
-(void)userContentController:(WKUserContentController *)c didReceiveScriptMessage:(WKScriptMessage *)msg {
    if(!msg.frameInfo.mainFrame || ![msg.body isKindOfClass:NSDictionary.class])return;
    NSDictionary *body=msg.body;
    NSString *op=body[@"op"];
    NSUserDefaults *defaults=NSUserDefaults.standardUserDefaults;
    if([op isEqual:@"boot"]){
        NSData *questions=[NSData dataWithContentsOfURL:[NSBundle.mainBundle URLForResource:@"questions" withExtension:@"json"]];
        NSArray *q=[NSJSONSerialization JSONObjectWithData:questions options:0 error:nil];
        [self send:@{@"op":@"ready", @"questions":q, @"state":[defaults dictionaryForKey:@"StudentProgress"]?:@{}}];return;
    }
    if([op isEqual:@"save"]){
        if([body[@"state"] isKindOfClass:NSDictionary.class])[defaults setObject:body[@"state"] forKey:@"StudentProgress"];return;
    }
    if(![op isEqual:@"run"]||self.busy)return;
    self.busy=YES;
    NSData *payload=[NSJSONSerialization dataWithJSONObject:body options:0 error:nil];
    dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED,0), ^{
        NSTask *task=[NSTask new];
        task.executableURL=[NSURL fileURLWithPath:@"/usr/bin/python3"];
        task.arguments=@[@"-I",@"-B", [NSBundle.mainBundle pathForResource:@"judge" ofType:@"py"]];
        NSPipe *input=NSPipe.pipe,*output=NSPipe.pipe;
        task.standardInput=input;task.standardOutput=output;task.standardError=NSFileHandle.fileHandleWithNullDevice;
        NSError *error=nil;
        NSDictionary *result=nil;
        if([task launchAndReturnError:&error]){
            [input.fileHandleForWriting writeData:payload error:&error];
            [input.fileHandleForWriting closeFile];
            NSData *data=[output.fileHandleForReading readDataToEndOfFile];
            [task waitUntilExit];
            result=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
        }
        dispatch_async(dispatch_get_main_queue(),^{
            self.busy=NO;
            [self send:@{@"op":@"finished", @"payload":result?:@{@"error":error.localizedDescription?:@"启动编译器失败，请检查本机命令行工具。"}}];
        });
    });
}
@end
int main(int argc,const char *argv[]) {
    @autoreleasepool {
        NSApplication *app=[NSApplication sharedApplication];
        [app setActivationPolicy:NSApplicationActivationPolicyRegular];
        Lab *delegate=[Lab new];app.delegate=delegate;[app run];
        (void)delegate;
    }
    return 0;
}

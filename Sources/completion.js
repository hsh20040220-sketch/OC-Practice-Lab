// Local Objective-C suggestions for the method-body editor. No network or indexer.
const ObjectiveCHints = (() => {
  const items = [];
  const add = (label, detail, snippet, aliases = '', isType = false) =>
    items.push({label, detail, snippet: snippet || label, aliases, isType});
  const simple = (names, detail, isType = false) =>
    names.split(' ').forEach(name => add(name, detail, name, '', isType));

  add('NSLog', '日志模板', 'NSLog(@"|");', 'log');
  add('dispatch_async', '异步提交到主队列',
    'dispatch_async(dispatch_get_main_queue(), ^{\n    |\n});', 'async main');
  add('dispatch_async', '异步提交到全局队列',
    'dispatch_async(dispatch_get_global_queue(QOS_CLASS_DEFAULT, 0), ^{\n    |\n});', 'async background');
  add('dispatch_get_main_queue', '主队列', 'dispatch_get_main_queue()', 'main');
  add('dispatch_get_global_queue', '全局并发队列',
    'dispatch_get_global_queue(QOS_CLASS_DEFAULT, 0)', 'global');
  add('dispatch_sync', '同步调用，注意死锁', 'dispatch_sync(|, ^{\n    \n});', 'sync');
  add('dispatch_queue_create', '创建串行队列',
    'dispatch_queue_create("lab.queue", DISPATCH_QUEUE_SERIAL)');
  add('dispatch_after', '延迟一秒提交',
    'dispatch_after(dispatch_time(DISPATCH_TIME_NOW, NSEC_PER_SEC), dispatch_get_main_queue(), ^{\n    |\n});');
  add('dispatch_group_create', '创建任务组', 'dispatch_group_create()');
  for (const action of ['enter','leave']) {
    add('dispatch_group_' + action, action === 'enter' ? '任务入组' : '任务离组',
       'dispatch_group_' + action + '(group);');
  }
  add('dispatch_group_notify', '组内任务完成后执行',
    'dispatch_group_notify(group, dispatch_get_main_queue(), ^{\n    |\n});');
  add('dispatch_group_async', '提交任务到组',
    'dispatch_group_async(group, dispatch_get_global_queue(QOS_CLASS_DEFAULT, 0), ^{\n    |\n});');
  add('dispatch_time', '计算派发时间', 'dispatch_time(DISPATCH_TIME_NOW, NSEC_PER_SEC)');
  add('block', '无参 Block', '^{\n    |\n}');
  simple('dispatch_queue_t dispatch_group_t dispatch_block_t dispatch_time_t dispatch_semaphore_t', 'GCD 类型', true);
  simple('DISPATCH_QUEUE_SERIAL DISPATCH_QUEUE_CONCURRENT DISPATCH_TIME_NOW DISPATCH_TIME_FOREVER QOS_CLASS_DEFAULT QOS_CLASS_USER_INITIATED QOS_CLASS_BACKGROUND QOS_CLASS_UTILITY', 'GCD 常量');
  simple('NSString NSArray NSDictionary NSNumber NSInteger NSUInteger', 'Foundation 类型', true);
  add('NSLog', '仅函数名');
  simple('NSData NSError NSJSONSerialization NSURLSession NSURLSessionDataTask NSURLRequest NSURLResponse NSHTTPURLResponse NSURL NSThread NSOperationQueue NSRunLoop NSRange NSNull NSMutableString NSMutableArray NSMutableDictionary NSMutableURLRequest NSObject NSTimeInterval', 'Foundation 类型', true);
  simple('NSEC_PER_SEC NSEC_PER_MSEC', 'GCD 常量');
  simple('NSUTF8StringEncoding NSURLErrorDomain NSURLErrorTimedOut NSURLErrorCancelled NSURLErrorNotConnectedToInternet', 'Foundation 常量');
  simple('statusCode localizedDescription domain code integerValue stringValue class isMainThread currentThread mainThread sharedSession length count alloc init new', '属性或方法');
  add('resume', '启动或恢复任务');
  add('stringWithFormat', '格式化字符串', 'stringWithFormat:@"|", ');
  add('isKindOfClass', '判断对象类型', 'isKindOfClass:|');
  add('isEqualToString', '比较字符串', 'isEqualToString:|');
  add('initWithData', 'UTF-8 解码', 'initWithData:data encoding:NSUTF8StringEncoding');
  add('JSONObjectWithData', '解析 JSON', 'JSONObjectWithData:data options:0 error:nil', 'json');
  for (const kind of ['URL', 'Request']) {
    const key = kind === 'URL' ? 'url' : 'request';
    add('dataTaskWith' + kind, '数据请求与回调',
        'dataTaskWith' + kind + ':' + key + ' completionHandler:^(NSData *data, NSURLResponse *response, NSError *error) {\n    |\n}');
  }
  add('completionHandler', '请求完成回调',
      'completionHandler:^(NSData *data, NSURLResponse *response, NSError *error) {\n    |\n}');
  add('if', '条件判断', 'if (|) {\n    \n}');
  add('else', '其他情况', 'else {\n    |\n}');
  add('return', '提前返回', 'return;');
  simple('nil YES NO BOOL id void int long double float char const static __block __weak __strong for while switch break continue sizeof self', '关键字');
  simple('@autoreleasepool @selector @try @catch @finally @available', 'Objective-C');

  function candidates(prefix, signature, before) {
    const vars = new Map();
    const local = (name, detail) => {
      if (name && !['void', 'const', 'id'].includes(name)) {
        vars.set(name, {label:name, detail, snippet:name, aliases:''});
      }
    };
    for (const m of signature.matchAll(/(?:\^\s*|\b(?:NS\w+|id|int|BOOL)\s*\*?\s+|\bNS\w+\s*\*\s*)([a-z_][a-zA-Z0-9_]*)\s*[,)]/g)) {
      local(m[1], '题目参数');
    }
    // Discard comments and literals so examples mentioned in them stay out of the menu.
    const source = before.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\])*"/g,' ');
    const decl = /\b(?:NS[A-Za-z0-9_]+|dispatch_\w+_t|id|BOOL|int|long|double|float|char|__auto_type)\b(?:\s*<[^;{}]+>)?\s*\**\s*([A-Za-z_]\w*)\s*(?=[,;=)])/g;
    for (const m of source.matchAll(decl)) local(m[1], '当前代码');
    const pool = [...vars.values(), ...items];
    if (signature.includes('NSInteger n)')) {
      pool.unshift({label:'SlowSquare',detail:'练习室函数',snippet:'SlowSquare(n)',aliases:''});
    }
    const needle=prefix.toLowerCase();
    function rank(x) {
      if (!needle) return 1;
      if (x.label.startsWith(prefix)) return 0;
      if (x.label.toLowerCase().startsWith(needle)) return 1;
      if (x.aliases && x.aliases.split(' ').some(a=>a.startsWith(needle))) return 2;
      if (needle.length>=3 && x.label.toLowerCase().includes(needle)) return 3;
      return 4;
    }
    // NS alone names a family of symbols. Wait for a more specific prefix
    // before offering code templates, so Tab cannot insert a whole call here.
    return pool.filter(x=>needle!=='ns' || x.snippet===x.label)
      .filter(x=>rank(x)<4 && !(x.label===prefix && x.snippet===prefix))
      .sort((a,b)=>rank(a)-rank(b)).slice(0,24);
  }
  function buildText(item,indent,suffix) {
    // Keep existing arguments and punctuation when completing in the middle of a line.
    let text = item.snippet;
    if (/^\s*[(\:]/.test(suffix)) text=item.label;
    if (suffix.trimStart().startsWith(';')) text=text.replace(/;$/,'');
    text=text.split('\n').map((s,i)=>i ? indent+s : s).join('\n');
    const cursor=text.indexOf('|');
    return {text:text.replace('|',''), offset:cursor===-1?text.length:cursor};
  }

  // The edit ends at the caret. Text already to its right belongs to the user.
  function planInsert(item, indent, prefix, right) {
    const word = right.match(/^[\p{ID_Continue}]+/u)?.[0] || '';
    const head = item.label.slice(0,prefix.length);
    if (word && prefix && head.toLowerCase() === prefix.toLowerCase() &&
        item.label.slice(prefix.length) === word) {
      // NSInt|eger: leave the matching tail in place and advance over it.
      return {text:head, offset:item.label.length, reused:true};
    }
    const insert = buildText(item,indent,right);
    if (word && item.isType) {
      // NSIn|m = ...: add a separator without consuming m or its initializer.
      insert.text += ' ';
      insert.offset = insert.text.length;
    }
    return insert;
  }

  function install(editor, getSignature, button) {
    let composing=false;
    const field=editor.getInputField();
    field.addEventListener('compositionstart',()=>{composing=true;editor.closeHint()});
    field.addEventListener('compositionend',()=>{composing=false});
    function find(cm,manual) {
      if(composing || cm.somethingSelected())return null;
      const pos=cm.getCursor(), line=cm.getLine(pos.line);
      const type=cm.getTokenTypeAt(pos) || '';
      if(/comment|string/.test(type))return null;
      const prefix=line.slice(0,pos.ch).match(/@?[a-zA-Z_][\w]*$/)?.[0] || '';
      if(!manual && prefix.length<2)return null;
      const from={line:pos.line,ch:pos.ch-prefix.length};
      const to={line:pos.line,ch:pos.ch};
      const indent=line.match(/^\s*/)[0];
      const options=candidates(prefix,getSignature(),cm.getRange({line:0,ch:0},from));
      if(!options.length)return null;
      const suffix=line.slice(to.ch);
      const list=options.flatMap(item=>{
        const insert=planInsert(item,indent,prefix,suffix);
        if(item.label==='NSLog' && item.snippet!==item.label &&
           (insert.reused || /^\s*\(/.test(suffix)))return [];
        const preview=item.label==='NSLog' && !insert.reused ? insert.text : item.label;
        return {
          text:item.label,
          displayText:preview+' · '+item.detail,
          render(node){
            const name=document.createElement('span'), detail=document.createElement('small');
            name.textContent=preview;detail.textContent=item.detail;node.append(name,detail);
          },
          hint(instance){
            const caret=instance.getCursor();
            if(instance.somethingSelected() || caret.line!==to.line || caret.ch!==to.ch ||
               instance.getLine(to.line)!==line)return;
            const index=instance.indexFromPos(from);
            instance.replaceRange(insert.text,from,to,'complete');
            instance.setCursor(instance.posFromIndex(index+insert.offset));
          }
        };
      });
      return list.length ? {from,to,list} : null;
    }
    function show(manual) {
      if(!find(editor,manual))return;
      editor.showHint({hint:cm=>find(cm,manual), completeSingle:false, closeOnPick:true});
    }
    editor.on('inputRead',(cm,change)=>{
      if (composing || change.origin!=='+input')return;
      // Finish CodeMirror's cursor callbacks before refreshing the keymap.
      // Waiting for a paint instead can leave the previous prefix selected.
      queueMicrotask(()=>{
        cm.closeHint();
        if (/[\w]$/.test(change.text[0]))show(false);
      });
    });
    editor.addKeyMap({'Alt-/':()=>show(true),'Ctrl-Space':()=>show(true)});
    button.addEventListener('mousedown',e=>e.preventDefault());
    button.onclick=()=>{editor.focus();show(true)};
  }
  return {install,candidates,buildText,planInsert};
})();
if (typeof module!=='undefined')module.exports=ObjectiveCHints;

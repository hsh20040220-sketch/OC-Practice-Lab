"""One compilation per submission, one isolated process and HTTP fixture per test."""
from pathlib import Path
import os, sys, tempfile, subprocess, signal, time, re, threading, json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from contextlib import contextmanager
ROOT = Path(__file__).resolve().parent
QUESTIONS = json.loads((ROOT/'questions.json').read_text())
CALLS = [
    'solve(input);',
    'solve(input.integerValue);',
    'greet(input, ^(NSString *s){emit(@"callback",s); NSLog(@"%@",s);});',
    'solve(url);',
    'solve(request);',
    'solve(request);',
    '''fetchUser(request, ^(NSString *name, NSString *message){
        emit((!!name == !!message)?@"invalid":@"callback", message ?: name);
        if (message) NSLog(@"失败 · %@", message);
        else NSLog(@"成功 · %@", name);
    });''',
    'solve(leftURL,rightURL);','solve(input,url);'
]
def source(q, code):
    i=q['id']
    base=(ROOT/'fixture.m').read_text()
    for a,b in [('SIGNATURE',q['signature']),('CALL_STUDENT',CALLS[i-1]),
                ('AFTER_RETURN','NSLog(@"已返回");' if i==3 else ''),
                ('TIME_LIMIT',str(1500 if i==9 else 1800 if i>=4 else 1200)),
                ('EXPECTED_COUNT',str(101 if i==9 else len(q['cases'][0]['expected'])))]:
        base=base.replace(a,b)
    return base.replace('STUDENT_CODE',code)

@contextmanager
def service(i,test):
    key=test['input']
    hits=[]
    if i<4:
        yield 0,hits
        return
    class API(BaseHTTPRequestHandler):
        def log_message(self,*args): pass
        def do_GET(self):
            if self.path not in ('/left','/right','/value'): self.send_error(404);return
            status=200
            delay=0.085
            text=test.get('body','')
            if i==8:
                right=self.path=='/right'
                delay=0.06 if (key=='firstR')==right else 0.29
                text=test['expected'][0].split(' + ')[int(right)]
            elif i==9: text=key
            else:
                if key=='slow': delay=2
                status={'missing':404,'busy':503}.get(key,200)
            hit={'path':self.path,'start':time.time(),'end':None,'status':status}
            hits.append(hit)
            time.sleep(delay)
            try:
                raw=text.encode()
                hit['end']=time.time()
                self.send_response(status)
                self.send_header('Content-Type', ('text/plain' if i in (4,8,9) else 'application/json')+'; charset=utf-8')
                self.send_header('Cache-Control','no-store')
                self.send_header('Content-Length',str(len(raw)))
                self.end_headers()
                self.wfile.write(raw)
            except OSError: pass
    with ThreadingHTTPServer(('127.0.0.1',0),API) as http:
        threading.Thread(target=http.serve_forever,args=(0.025,),daemon=True).start()
        try: yield http.server_port,hits
        finally: http.shutdown()

def exec_limited(args,folder,limit):
    with open(folder/'out','wb') as out, open(folder/'err','wb') as err:
        env={'PATH':'/usr/bin:/bin:/usr/sbin:/sbin','LC_ALL':'en_US.UTF-8','TMPDIR':str(folder),'HOME':str(folder),'CFFIXED_USER_HOME':str(folder)}
        proc=subprocess.Popen(args,cwd=folder,stdin=subprocess.DEVNULL,stdout=out,stderr=err,env=env,start_new_session=True)
        try: status=proc.wait(timeout=limit)
        except subprocess.TimeoutExpired:
            try: os.killpg(proc.pid,signal.SIGKILL)
            except ProcessLookupError: pass
            proc.wait();status=124
    def read(name):
        with open(folder/name,'rb') as f:return f.read(64000).decode('utf8','replace')
    return status,read('out'),read('err')

def validate(i,test,events,hits):
    logs=[x for x in events if x['kind']=='log']
    types=[e['kind'] for e in events]
    if 'returned' not in types:return '当前方法没有正常返回。检查是否发生了阻塞。'
    if i==9:return ''
    ret=types.index('returned')
    logidx=[j for j,t in enumerate(types) if t=='log']
    if 4<=i<=8:
        if not hits:return '接口没有收到请求。创建 task 后还要调用 [task resume]。'
        if i!=8 and (len(hits)!=1 or hits[0]['path']!='/value'):return '请用传入的地址发起一次请求。'
        if i==8:
            if sorted(h['path'] for h in hits)!=['/left','/right']: return '左右接口都需要请求一次。'
            if not all(h['end'] for h in hits):return '需要等两份数据都返回。'
            if max(h['start'] for h in hits)>=min(h['end'] for h in hits):return '两个请求串起来了。请先启动两个任务，再等待结果。'
    if i==2:
        if types.count('square')!=1:return '需要执行一次 SlowSquare(n)，请用它计算结果。'
        calc=events[types.index('square')]
        if calc['main']:return 'SlowSquare 在主线程执行了。请把计算放进全局队列。'
        if calc['value']!=test['input']:return '把输入的 n 原样传给 SlowSquare。'
        if 'calculated' not in types or types.index('calculated')<ret:return '主线程应当先返回，不要同步等计算完成。'
    if i in (3,7):
        if 'invalid' in types:return 'name 和 message 必须有一个是 nil，另一个有值。'
        if types.count('callback')!=1:return '请实际调用一次 completion。只用 NSLog 打印不会触发回调。'
        if types.index('callback')<ret:return '回调发生在当前方法返回之前。把回调交给主队列异步执行。'
        if not events[types.index('callback')]['main']:return 'completion 应该在主线程上调用。'
    if not logs:return '还没有输出。用 NSLog 打印内容，检查异步回调有没有执行。'
    if [x['value'] for x in logs]!=test['expected']:
        if i==1 and len(logs)==2:return '现在只有两行。试着在中间加一个 dispatch_async，把 input 交给主队列打印。'
        if i==1 and len(logs)>1 and logs[1]['value']==test['input']:return '输入提前打印了。请把打印 input 的语句放进异步 Block。'
        if i==5 and test['input'] in ('missing','busy'):return '即使 error 为空，也要读取服务器返回的 statusCode。'
        if i==4 and len(logs)==1:return '收到数据后，在完成回调里把 data 解码并打印。'
        return '对照预期和实际输出，检查顺序、标点和不同输入。'
    if i in (1,2,3,7,8) and any(not x['main'] for x in logs):return '输出内容正确。再检查线程，最终结果需要由主线程打印。'
    if i in (1,2,4) and (logidx[-2]>ret or logidx[-1]<ret):return '最后一行要在方法返回后打印，此前的日志应在方法返回前打印。'
    if i==2 and logidx[-1]<types.index('calculated'):return '请等待实际计算结果再打印。'
    if i in (5,6,7,8) and logidx[0]<ret:return '当前方法在等待网络。请让它先返回，再在回调中处理数据。'
    return ''

def execute(i,test,d,binary):
    with service(i,test) as (port,hits):
        sb=(ROOT/'student.sb').read_text().replace('localhost:PORT','localhost:'+str(port or 1))
        status,out,err=exec_limited(['/usr/bin/sandbox-exec','-D','EXE='+str(binary),'-p',sb,str(binary),test['input'],'http://127.0.0.1:'+str(port)],d,3.7)
    events=[]
    for line in out.splitlines():
        try: event=json.loads(line)
        except ValueError: continue
        if type(event)==dict and all(k in event for k in ['kind','main','ms','value','thread']):events.append(event)
    problem=''
    if status==124 or status==-signal.SIGXCPU:problem='运行超时。检查主线程是否一直在等待，或出现了无限循环。'
    elif status==65:problem='输出超过 100 行，练习室已停止运行。'
    elif status or not any(x['kind']=='finish' for x in events):
        problem='程序异常结束。检查是否在主线程同步派发到主队列，或访问了错误的数据类型。'
        useful=[s for s in err.splitlines() if 'exception' in s or 'reason:' in s or 'sandbox-exec:' in s]
        if useful:problem+=' '+useful[0][:260]
    else:problem=validate(i,test,events,hits)
    if events and hits and 'wall' in events[0]:
        zero=events[0]['wall']
        for h in hits:
            for stamp,key,value in [(h['start'],'received','GET '+h['path']),(h['end'],'responded','HTTP '+str(h['status']))]:
                if stamp is None:continue
                events.append(dict(ms=max(0,int(1000*(stamp-zero))),main=False,thread=-1,kind=key,value=value))
        events.sort(key=lambda e:(e['ms'],0 if e['kind']=='responded' else 1))
    return dict(input=test['input'],expected=test['expected'],label=test['label'],problem=problem,ok=not problem,
                events=[e for e in events if e['kind']!='finish'],requests=len(hits))

def run(data):
    i=int(data['id'])
    if not 1<=i<=len(QUESTIONS): raise ValueError('无效题号')
    q=QUESTIONS[i-1]
    code=data['code']
    if not isinstance(code,str) or len(code)>36000:raise ValueError('请将这一题控制在 36,000 字以内。')
    if data.get('all') and i!=9:tests=q['cases']
    elif q['custom']:
        v=str(data.get('input','')).strip()
        if len(v)>120 or not v or chr(0) in v:raise ValueError('输入需要 1 到 120 个字符。')
        if i==2:
            if not re.fullmatch(r'[+-]?[0-9]{1,7}',v) or abs(int(v))>1000000:raise ValueError('请输入 -1000000 到 1000000 之间的整数。')
            v=str(int(v))
        expected=['A','C',v] if i==1 else ['继续',str(int(v)**2)] if i==2 else ['已返回','你好，'+v] if i==3 else []
        tests=[dict(input=v,expected=expected,label=v)]
    else:tests=[q['cases'][int(data.get('case',0))]]
    with tempfile.TemporaryDirectory(prefix='oc-practice-') as folder:
        d=Path(folder).resolve()
        binary=d/'PracticeRun'
        src=d/'main.m'
        src.write_text(source(q,code))
        def find(*args):return subprocess.check_output(['/usr/bin/xcrun',*args],timeout=5,text=True).strip()
        args=['/usr/bin/sandbox-exec','-D','BUILD='+str(d),'-f',str(ROOT/'compiler.sb'),find('--find','clang'),
          '-isysroot',find('--sdk','macosx','--show-sdk-path'),'-fobjc-arc','-fblocks','-fno-modules','-fno-color-diagnostics','-Wno-unused-variable','-ferror-limit=4','-framework','Foundation',str(src),'-o',str(binary)]
        status,out,err=exec_limited(args,d,12)
        err=err.replace(str(src),'lab.m').strip()
        if status:
            if status==124:err='编译超时。请检查代码长度与嵌套。'
            return dict(compileError=err[:3500] or '编译失败，检查语法。')
        return dict(results=[execute(i,test,d,binary) for test in tests],warning=err[:1800])
if __name__=='__main__':
    try: result=run(json.load(sys.stdin))
    except Exception as exc:result=dict(error=str(exc))
    print(json.dumps(result,ensure_ascii=False))

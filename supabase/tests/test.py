from decimal import Decimal as Dec,ROUND_HALF_UP
import psycopg2,random,uuid,datetime as D
c=psycopg2.connect(host='/tmp',port=5544,user='postgres',dbname='t');c.autocommit=True;q=c.cursor()
ok=0
def as_(u,sql,*a):
    q.execute("select set_config('request.uid',%s,false)",(str(u) if u else '',));q.execute('set role '+('authenticated' if u else 'anon'))
    try:q.execute(sql,a);return q.fetchall() if q.description else None
    finally:q.execute('reset role')
def bad(u,sql,*a,has=''):
    global ok
    try:as_(u,sql,*a)
    except psycopg2.Error as e:
        assert has.lower() in str(e).lower(),(sql,str(e));ok+=1;return
    raise AssertionError('allowed: '+sql+str(a))
def eq(a,b):
    global ok;assert a==b,(a,b);ok+=1
def user(e,conf=True):
    u=uuid.uuid4();q.execute('insert into auth.users values(%s,%s,%s)',(str(u),e,D.datetime.now() if conf else None));return u
q.execute("insert into members(name,is_commissioner,handicap_index) values('Boss',true,10) returning id");boss_m=q.fetchone()[0];q.execute("insert into member_emails values(%s,'boss@x.com')",(boss_m,))
fake=user('Boss@x.com',False);bad(fake,'select claim_membership()',has='league list')
B=user('BOSS@x.com');eq(as_(B,'select claim_membership()')[0][0],boss_m);eq(as_(B,'select claim_membership()')[0][0],boss_m)
q.execute("update auth.users set email_confirmed_at=now() where id=%s",(str(fake),));bad(fake,'select claim_membership()',has='league list')
out=user('stranger@x.com');bad(out,'select claim_membership()');eq(as_(out,'select count(*) from members')[0][0],0);bad(None,'select * from members',has='permission');bad(None,'select claim_membership()',has='permission')
S="select save_member(%s,%s,%s,%s,%s,%s,%s)"
M={};U={}
for i,n in enumerate('ABCDEFGH'):
    M[n]=as_(B,S,None,n,n+'@x.com',round(random.uniform(-2,40),1),None,True,False)[0][0];U[n]=user(n.lower()+'@x.com');eq(as_(U[n],'select claim_membership()')[0][0],M[n])
bad(U['A'],S,None,'Z','z@x.com',1,None,True,True,has='commissioner');bad(B,S,None,'a','q@x.com',1,None,True,False,has='already');bad(B,S,boss_m,'Boss','boss@x.com',10,None,True,False,has='at least one')
eq(as_(U['A'],'select count(*) from member_emails')[0][0],1);eq(as_(B,'select count(*) from member_emails')[0][0],9)
for t in ['members','rounds','seasons','change_log','member_emails']:
    bad(U['A'],f'delete from {t}',has='permission');bad(B,f'update {t} set id=id' if t!='member_emails' else 'update member_emails set email=email',has='permission') if t!='change_log' else bad(B,"update change_log set summary='x'",has='permission')
bad(U['A'],"select private.log('x')",has='permission')
N="select save_nine(null,'Course','Front','White',35.5,125,'{4,3,5,4,4,3,4,5,4}',%s)"
nine=as_(B,N,[5,17,1,9,13,15,3,7,11])[0][0];eq(as_(U['A'],'select stroke_index from nines')[0][0],[3,9,1,5,7,8,2,4,6]);bad(B,N,[1,1,2,3,4,5,6,7,8]);bad(U['A'],N,[1,2,3,4,5,6,7,8,9],has='commissioner')
for ix,want in [(20,round(10*125/113-.5)),(-2.0,-2),(0,0)]:
    q.execute('select private.course_handicap(%s,125,35.5,36)',(ix,));eq(q.fetchone()[0],want)
q.execute('select private.today()');T=q.fetchone()[0]
SS="select save_season(%s,'S',%s,%s,%s,%s)"
start=T-D.timedelta(days=16*7+3);bad(B,SS,None,start,5,6,2,has='rounds needed');s=as_(B,SS,None,start,20,15,2)[0][0]
R="select submit_round(%s,%s,%s,%s,%s,%s,%s)";H=[5,4,6,5,5,4,5,6,5]
def sub(u,day,att,h=H,p=None,m=None,i=None):return as_(u,R,i or str(uuid.uuid4()),nine,day,h,att,p,m)[0][0]
def nsub(u,day,att,h=H,p=None,m=None,has='',i=None):bad(u,R,i or str(uuid.uuid4()),nine,day,h,att,p,m,has=has)
nsub(U['A'],T,M['B'],has='no active');as_(B,"select set_season_status(%s,'active')",s)
s2=as_(B,SS,None,T,20,15,2)[0][0];bad(B,"select set_season_status(%s,'active')",s2,has='already active')
i=str(uuid.uuid4());sub(U['A'],T,M['B'],p=[2]*9,i=i);eq(sub(U['A'],T,M['B'],i=i),i);nsub(U['A'],T,M['B'],has='already posted');nsub(U['B'],T,M['A'],i=i,has='already used')
nsub(U['B'],T,M['B'],has='choose the bfa');nsub(U['B'],T+D.timedelta(1),M['A'],has='date');nsub(U['B'],T-D.timedelta(20),M['A'],has='deadline');nsub(U['B'],start-D.timedelta(1),M['A'],has='outside');nsub(U['B'],T,M['A'],h=[4]*8,has='all 9');nsub(U['B'],T,M['A'],p=[5]*9,has='putts');nsub(U['B'],T,M['A'],m=M['C'],has='commissioner');nsub(U['B'],T,M['A'],h=[4]*8+[None],has='all 9')
A='select attest_round(%s,%s,%s)'
bad(U['A'],A,i,True,None,has='own');bad(U['C'],A,i,True,None,has='playing partner');bad(B,A,i,True,None,has='reason');bad(U['B'],A,i,False,None,has='why');as_(U['B'],A,i,False,'wrong hole 3');bad(U['B'],A,i,True,None,has='waiting')
i=sub(U['A'],T,M['B']);as_(U['A'],'select withdraw_round(%s)',i);i=sub(U['A'],T,M['B']);as_(U['B'],A,i,True,None);bad(U['A'],'select withdraw_round(%s)',i)
bad(U['A'],"select correct_round(%s,%s,'x')",i,H,has='commissioner');bad(B,"select correct_round(%s,%s,' ')",i,H,has='reason');as_(B,"select correct_round(%s,%s,'typo')",i,[4]*9);eq(as_(U['C'],'select gross from rounds where id=%s',i)[0][0],36)
b=sub(B,T,M['A']);bad(B,A,b,True,'me',has='own');as_(U['A'],A,b,True,None)
# brackets
as_(B,"""select set_brackets(%s,'[{"name":"Low"},{"name":"High"}]')""",s);br=as_(U['A'],'select id,name from brackets order by position')
as_(B,'select assign_bracket(%s,%s,%s)',s,M['A'],br[0][0]);as_(B,'select set_brackets(%s,%s)',s,'[{"id":"%s","name":"High"},{"id":"%s","name":"Low"},{"name":"New"}]'%(br[0][0],br[1][0]));eq(as_(U['A'],'select count(*) from bracket_members')[0][0],1)
bad(B,"""select set_brackets(%s,'[{"name":"x"},{"name":"X"}]')""",s,has='own name');bad(U['A'],"select set_brackets(%s,'[]')",s,has='commissioner')
# handicap flow
r=as_(U['C'],'select request_handicap(12.3)')[0][0];r=as_(U['C'],'select request_handicap(12.4)')[0][0];eq(as_(U['D'],'select count(*) from handicap_requests')[0][0],0);bad(U['C'],'select decide_handicap(%s,true)',r,has='commissioner');as_(B,'select decide_handicap(%s,true)',r);eq(float(as_(B,'select handicap_index from members where id=%s',M['C'])[0][0]),12.4)
as_(B,"select post_announcement('hi')");bad(U['A'],"select post_announcement('hi')",has='commissioner')
# random seasons vs an independent calculation
q.execute('delete from rounds')
def check(weeks,need,grace):
    st={};q.execute('select member_id,week,net,status from rounds');
    for m,w,n,x in q.fetchall():st.setdefault(m,[]).append((w,n,x))
    exp={}
    for n,m in list(M.items())+[('Boss',boss_m)]:
        L=[x for x in st.get(m,[]) if x[0]<=weeks and x[2] in('pending','attested')];a=sorted(x[1] for x in L if x[2]=='attested');bst=a[:need];used={x[0] for x in L}
        poss=sum(x[2]=='pending' for x in L)+sum(1 for w in range(1,weeks+1) if w not in used and T<=start+D.timedelta(days=w*7-1+grace))
        exp[n]=(len(a),len(bst),float((Dec(sum(bst))/Dec(len(bst))).quantize(Dec('0.01'),ROUND_HALF_UP)) if bst else None,len(a)>=need,poss,need-len(a)>poss,sum(bst)/len(bst) if bst else None)
    got=as_(U['A'],'select place,name,attested,counting,net_average,qualified,still_possible,disqualified from season_standings(%s)',s);eq(len(got),9)
    for p,n,a,k,av,ql,ps,dq in got:
        e=exp[n];eq((a,k,None if av is None else float(av),ql,ps,dq),e[:6]);eq(p,None if dq or not bst_ok(e) else 1+sum(1 for z in exp.values() if not z[5] and z[6] is not None and z[6]<e[6]-1e-12))
def bst_ok(e):return e[6] is not None
for trial in range(12):
    q.execute('delete from rounds')
    for n,m in M.items():
        pr=random.choice([.5,.8,.95,1])
        for w in range(1,18):
            if random.random()<pr:
                d=min(T,start+D.timedelta(days=(w-1)*7+random.randint(0,3)));att=random.choice([x for k,x in M.items() if k!=n]);rid=sub(B,d,att,[random.randint(3,7) for _ in range(9)],m=m)
                z=random.random()
                if z<.88:as_(U[[k for k,x in M.items() if x==att][0]],A,rid,z<.85,'n')
    for wk,nd,gr in [(20,15,2),(17,15,2),(25,12,0),(14,14,7),(19,3,3)]:
        as_(B,SS,s,start,wk,nd,gr);check(wk,nd,gr)
bad(B,SS,s,start+D.timedelta(7),20,15,2,has='start date')
as_(B,S,M['H'],'H','h@x.com',5,None,False,False);eq(as_(U['H'],'select count(*) from rounds')[0][0],0);bad(U['H'],"select request_handicap(3)",has='active league')
as_(U['A'],'select * from week_low_rounds(%s,3)',s)
print('passed',ok)

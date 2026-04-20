import { useState, useEffect, useCallback } from "react";

// ── THEME ────────────────────────────────────────────────────────────────────
const P="#00C07F",PD="#00A36C",BG="#F8FAFC",W="#FFFFFF",T="#0F172A",M="#64748B",
      R="#EF4444",O="#F59E0B",BR="#E2E8F0",LG="#ECFDF5",LR="#FEF2F2",LO="#FFFBEB";

const s={
  page:{minHeight:"100vh",background:BG,maxWidth:420,margin:"0 auto",display:"flex",flexDirection:"column",fontFamily:"system-ui,sans-serif"},
  card:{background:W,borderRadius:16,padding:"16px 18px",margin:"10px 16px",boxShadow:"0 1px 4px rgba(0,0,0,.08)"},
  input:{width:"100%",background:BG,border:`1.5px solid ${BR}`,borderRadius:10,color:T,padding:"12px 14px",fontSize:15,outline:"none",boxSizing:"border-box",marginTop:6},
  btn:(v="p")=>({width:"100%",padding:"14px",borderRadius:12,border:"none",fontWeight:700,fontSize:15,cursor:"pointer",
    background:v==="p"?P:v==="d"?R+"22":v==="w"?W:BR,
    color:v==="p"?W:v==="d"?R:v==="w"?P:T,
    marginTop:10,boxShadow:v==="p"?"0 4px 12px "+P+"55":"none"}),
  label:{fontSize:12,color:M,letterSpacing:.4,textTransform:"uppercase",fontWeight:600,marginBottom:2},
  section:{fontSize:11,color:M,letterSpacing:1,textTransform:"uppercase",fontWeight:700,padding:"14px 16px 6px"},
  row:{display:"flex",justifyContent:"space-between",alignItems:"center"},
  back:{background:"none",border:"none",fontSize:22,cursor:"pointer",color:T,padding:"0 10px 0 0"},
  header:{padding:"16px 20px",background:W,borderBottom:`1px solid ${BR}`,display:"flex",alignItems:"center",justifyContent:"space-between",boxShadow:"0 1px 3px rgba(0,0,0,.05)"},
  nav:{position:"fixed",bottom:0,left:"50%",transform:"translateX(-50%)",width:"100%",maxWidth:420,background:W,borderTop:`1px solid ${BR}`,display:"flex",justifyContent:"space-around",padding:"10px 0 14px",zIndex:100},
  navItem:a=>({display:"flex",flexDirection:"column",alignItems:"center",gap:3,cursor:"pointer",color:a?P:M,fontSize:11,fontWeight:a?700:400}),
};

function badge(st){
  const m={pending:[LO,O,"Pending"],approved:[LG,P,"Approved"],rejected:[LR,R,"Rejected"],active:[LG,P,"Active"],paid:[BG,M,"Paid"],overdue:[LR,R,"Overdue"]};
  const[bg,c,label]=m[st]||[BG,M,st];
  return <span style={{fontSize:11,padding:"3px 10px",borderRadius:20,background:bg,color:c,fontWeight:700,letterSpacing:.3}}>{label}</span>;
}

function calcEMI(a,r,m){const x=r/100/12;if(x===0)return a/m;return(a*x*Math.pow(1+x,m))/(Math.pow(1+x,m)-1);}
function fmtDate(d){return new Date(d).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});}
function nextDue(s,p){const d=new Date(s);d.setMonth(d.getMonth()+p+1);return fmtDate(d);}

// ── SUPABASE DB ───────────────────────────────────────────────────────────────
function createDB(url,key){
  const h={"apikey":key,"Authorization":`Bearer ${key}`,"Content-Type":"application/json","Prefer":"return=representation"};
  const q=(t,qs="")=>fetch(`${url}/rest/v1/${t}${qs}`,{headers:h}).then(async r=>{if(!r.ok)throw new Error(await r.text());return r.json();});
  const m=(t,qs,method,body)=>fetch(`${url}/rest/v1/${t}${qs}`,{method,headers:h,body:JSON.stringify(body)}).then(async r=>{if(!r.ok)throw new Error(await r.text());return r.json();});
  return{
    // customers
    getCustomerByPhone:ph=>q("customers",`?phone=eq.${ph}`),
    insertCustomer:c=>m("customers","","POST",c).then(r=>r[0]),
    // applications
    getApplications:(qs="")=>q("applications",`?order=created_at.desc${qs}`),
    getCustomerApplications:cid=>q("applications",`?customer_id=eq.${cid}&order=created_at.desc`),
    insertApplication:a=>m("applications","","POST",a).then(r=>r[0]),
    updateApplication:(id,u)=>m("applications",`?id=eq.${id}`,"PATCH",u).then(r=>r[0]),
    // loans
    getLoans:(qs="")=>q("loans",`?order=created_at.desc${qs}`),
    getCustomerLoans:cid=>q("loans",`?customer_id=eq.${cid}&order=created_at.desc`),
    updateLoan:(id,u)=>m("loans",`?id=eq.${id}`,"PATCH",u).then(r=>r[0]),
    insertLoan:l=>m("loans","","POST",l).then(r=>r[0]),
    // config
    getConfig:()=>q("app_config",""),
  };
}

const SQL=`-- Run this in Supabase SQL Editor

create table customers (
  id bigserial primary key,
  name text not null,
  phone text unique not null,
  address text default '',
  created_at timestamptz default now()
);

create table applications (
  id bigserial primary key,
  customer_id bigint references customers(id),
  customer_name text,
  phone text,
  amount numeric not null,
  purpose text default '',
  months integer not null,
  status text default 'pending',
  interest numeric default 0,
  amount_approved numeric default 0,
  reject_reason text default '',
  created_at timestamptz default now()
);

create table loans (
  id bigserial primary key,
  application_id bigint,
  customer_id bigint references customers(id),
  customer_name text,
  phone text,
  amount numeric not null,
  interest numeric not null,
  months integer not null,
  start_date date not null,
  paid integer default 0,
  status text default 'active',
  payments jsonb default '[]',
  created_at timestamptz default now()
);

create table app_config (
  id bigserial primary key,
  admin_password text default 'admin123',
  app_name text default 'LendTrack',
  max_loan numeric default 100000,
  default_interest numeric default 5
);

alter table customers enable row level security;
alter table applications enable row level security;
alter table loans enable row level security;
alter table app_config enable row level security;
create policy "all" on customers for all using (true);
create policy "all" on applications for all using (true);
create policy "all" on loans for all using (true);
create policy "all" on app_config for all using (true);

insert into app_config (admin_password,app_name) values ('admin123','LendTrack');`;

// ══════════════════════════════════════════════════════════════════════════════
// SETUP SCREEN
// ══════════════════════════════════════════════════════════════════════════════
function SetupScreen({onConnect}){
  const[url,setUrl]=useState(""),[key,setKey]=useState(""),[loading,setLoading]=useState(false),[err,setErr]=useState(""),[showSQL,setShowSQL]=useState(false);
  const connect=async()=>{
    if(!url||!key)return;setLoading(true);setErr("");
    try{const db=createDB(url.trim(),key.trim());await db.getConfig();onConnect(db);}
    catch(e){setErr("Connection failed. Check your URL and key.");}
    setLoading(false);
  };
  return(
    <div style={{minHeight:"100vh",background:`linear-gradient(160deg,${P} 0%,${PD} 100%)`,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:24}}>
      <div style={{fontSize:56,marginBottom:8}}>🏦</div>
      <div style={{fontSize:28,fontWeight:800,color:W,marginBottom:4}}>LendTrack</div>
      <div style={{fontSize:14,color:W+"cc",marginBottom:32,textAlign:"center"}}>Your personal lending platform</div>
      <div style={{width:"100%",maxWidth:400,background:W,borderRadius:20,padding:"24px 20px",boxShadow:"0 20px 60px rgba(0,0,0,.2)"}}>
        <div style={{fontWeight:700,fontSize:16,color:T,marginBottom:4}}>Connect Supabase Database</div>
        <div style={{fontSize:13,color:M,marginBottom:16}}>Free forever — your data stays yours.</div>
        <div style={{background:LG,borderRadius:12,padding:"12px 14px",marginBottom:16}}>
          <div style={{fontSize:12,fontWeight:700,color:P,marginBottom:8}}>3-STEP SETUP</div>
          {[["1","supabase.com → Sign up free → New Project"],["2","SQL Editor → paste SQL below → Run"],["3","Settings → API → copy URL & anon key"]].map(([n,t])=>(
            <div key={n} style={{display:"flex",gap:8,marginBottom:6,alignItems:"flex-start"}}>
              <div style={{width:20,height:20,borderRadius:10,background:P,color:W,fontSize:11,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{n}</div>
              <div style={{fontSize:12,color:T,lineHeight:1.5}}>{t}</div>
            </div>
          ))}
          <div onClick={()=>setShowSQL(s=>!s)} style={{fontSize:12,color:P,cursor:"pointer",marginTop:6,fontWeight:600}}>{showSQL?"▲ Hide SQL":"▼ Show SQL to copy"}</div>
          {showSQL&&<pre style={{background:"#1E293B",borderRadius:8,padding:10,fontSize:10,color:"#4ADE80",overflowX:"auto",marginTop:8,whiteSpace:"pre-wrap",wordBreak:"break-all",fontFamily:"monospace",lineHeight:1.5}}>{SQL}</pre>}
        </div>
        <div style={{marginBottom:12}}><div style={s.label}>Project URL</div><input placeholder="https://xxxx.supabase.co" value={url} onChange={e=>setUrl(e.target.value)} style={s.input}/></div>
        <div style={{marginBottom:12}}><div style={s.label}>Anon Key</div><input placeholder="eyJhbGci..." value={key} onChange={e=>setKey(e.target.value)} style={s.input}/></div>
        {err&&<div style={{fontSize:13,color:R,marginBottom:8,textAlign:"center"}}>{err}</div>}
        <button style={s.btn()} onClick={connect} disabled={loading}>{loading?"Connecting...":"🔌 Connect & Launch"}</button>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// LANDING SCREEN
// ══════════════════════════════════════════════════════════════════════════════
function LandingScreen({onCustomer,onAdmin,config}){
  return(
    <div style={{...s.page,background:`linear-gradient(160deg,${P} 0%,${PD} 100%)`}}>
      {/* Hero */}
      <div style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:"40px 24px 20px"}}>
        <div style={{fontSize:52,marginBottom:12}}>💰</div>
        <div style={{fontSize:30,fontWeight:800,color:W,textAlign:"center",lineHeight:1.2,marginBottom:8}}>{config?.app_name||"LendTrack"}</div>
        <div style={{fontSize:16,color:W+"cc",textAlign:"center",marginBottom:8}}>Fast loans for people you trust</div>
        <div style={{background:W+"22",borderRadius:12,padding:"10px 20px",marginBottom:32,textAlign:"center"}}>
          <div style={{fontSize:24,fontWeight:800,color:W}}>Up to ₹{((config?.max_loan||100000)/1000).toFixed(0)}K</div>
          <div style={{fontSize:12,color:W+"aa"}}>Instant approval • Low interest</div>
        </div>
        {/* Feature pills */}
        <div style={{display:"flex",gap:8,flexWrap:"wrap",justifyContent:"center",marginBottom:32}}>
          {["⚡ Fast Approval","🔒 Secure","📱 100% Online","💳 Easy Repayment"].map(f=>(
            <div key={f} style={{background:W+"22",borderRadius:20,padding:"6px 14px",fontSize:12,color:W,fontWeight:500}}>{f}</div>
          ))}
        </div>
      </div>
      {/* Actions */}
      <div style={{background:W,borderRadius:"24px 24px 0 0",padding:"28px 24px 40px"}}>
        <button style={{...s.btn(),background:P,color:W,boxShadow:`0 4px 16px ${P}66`}} onClick={()=>onCustomer("register")}>Apply for a Loan</button>
        <button style={{...s.btn("w"),border:`1.5px solid ${BR}`}} onClick={()=>onCustomer("login")}>I already have an account</button>
        <div onClick={onAdmin} style={{textAlign:"center",fontSize:13,color:M,marginTop:16,cursor:"pointer"}}>Admin Login →</div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// CUSTOMER REGISTER
// ══════════════════════════════════════════════════════════════════════════════
function CustomerRegister({db,onBack,onLogin,onSuccess}){
  const[form,setForm]=useState({name:"",phone:"",address:""}),[loading,setLoading]=useState(false),[err,setErr]=useState("");
  const setF=k=>e=>setForm(f=>({...f,[k]:e.target.value}));
  const submit=async()=>{
    if(!form.name||!form.phone){setErr("Name and phone are required.");return;}
    setLoading(true);setErr("");
    try{
      const ex=await db.getCustomerByPhone(form.phone);
      if(ex.length>0){setErr("Phone already registered. Please login.");setLoading(false);return;}
      const c=await db.insertCustomer({name:form.name.trim(),phone:form.phone.trim(),address:form.address.trim()});
      onSuccess(c);
    }catch(e){setErr("Registration failed. Try again.");}
    setLoading(false);
  };
  return(
    <div style={s.page}>
      <div style={s.header}>
        <button style={s.back} onClick={onBack}>←</button>
        <div style={{fontSize:17,fontWeight:700}}>Create Account</div>
        <div/>
      </div>
      <div style={{flex:1,overflowY:"auto",paddingBottom:24}}>
        <div style={{padding:"20px 16px 8px"}}>
          <div style={{fontSize:22,fontWeight:800,color:T}}>Join LendTrack</div>
          <div style={{fontSize:14,color:M,marginTop:4}}>Quick registration — takes 2 minutes</div>
        </div>
        <div style={s.card}>
          {[["Full Name","name","text","e.g. Ravi Kumar"],["Phone Number","phone","tel","e.g. 9876543210"],["Address","address","text","Your city / area"]].map(([l,k,t,p])=>(
            <div key={k} style={{marginBottom:16}}><div style={s.label}>{l}</div><input type={t} placeholder={p} value={form[k]} onChange={setF(k)} style={s.input}/></div>
          ))}
          {err&&<div style={{fontSize:13,color:R,marginBottom:8}}>{err}</div>}
          <button style={s.btn()} onClick={submit} disabled={loading}>{loading?"Registering...":"Create Account"}</button>
        </div>
        <div style={{textAlign:"center",fontSize:13,color:M,marginTop:8,cursor:"pointer"}} onClick={onLogin}>Already registered? <span style={{color:P,fontWeight:600}}>Login here</span></div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// CUSTOMER LOGIN
// ══════════════════════════════════════════════════════════════════════════════
function CustomerLogin({db,onBack,onRegister,onSuccess}){
  const[phone,setPhone]=useState(""),[loading,setLoading]=useState(false),[err,setErr]=useState("");
  const login=async()=>{
    if(!phone){setErr("Enter your phone number.");return;}
    setLoading(true);setErr("");
    try{
      const res=await db.getCustomerByPhone(phone.trim());
      if(res.length===0){setErr("Phone not found. Please register first.");setLoading(false);return;}
      onSuccess(res[0]);
    }catch(e){setErr("Login failed. Try again.");}
    setLoading(false);
  };
  return(
    <div style={s.page}>
      <div style={s.header}><button style={s.back} onClick={onBack}>←</button><div style={{fontSize:17,fontWeight:700}}>Login</div><div/></div>
      <div style={{flex:1,display:"flex",flexDirection:"column",justifyContent:"center",padding:"0 16px 40px"}}>
        <div style={{textAlign:"center",marginBottom:32}}>
          <div style={{fontSize:48,marginBottom:8}}>📱</div>
          <div style={{fontSize:22,fontWeight:800,color:T}}>Welcome back!</div>
          <div style={{fontSize:14,color:M,marginTop:4}}>Enter your phone number to continue</div>
        </div>
        <div style={s.label}>Phone Number</div>
        <input type="tel" placeholder="e.g. 9876543210" value={phone} onChange={e=>setPhone(e.target.value)} style={s.input}/>
        {err&&<div style={{fontSize:13,color:R,marginTop:8}}>{err}</div>}
        <button style={s.btn()} onClick={login} disabled={loading}>{loading?"Logging in...":"Login"}</button>
        <div style={{textAlign:"center",fontSize:13,color:M,marginTop:12,cursor:"pointer"}} onClick={onRegister}>New user? <span style={{color:P,fontWeight:600}}>Register here</span></div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// CUSTOMER HOME
// ══════════════════════════════════════════════════════════════════════════════
function CustomerHome({db,customer,onLogout}){
  const[tab,setTab]=useState("home"),[apps,setApps]=useState([]),[loans,setLoans]=useState([]),[loading,setLoading]=useState(true),[selected,setSelected]=useState(null),[view,setView]=useState(null);

  const load=useCallback(async()=>{
    setLoading(true);
    try{
      const[a,l]=await Promise.all([db.getCustomerApplications(customer.id),db.getCustomerLoans(customer.id)]);
      setApps(a);setLoans(l);
    }catch(e){}
    setLoading(false);
  },[db,customer.id]);

  useEffect(()=>{load();},[load]);

  const activeLoans=loans.filter(l=>l.status==="active"||l.status==="overdue");
  const pendingApps=apps.filter(a=>a.status==="pending");
  const hasActive=activeLoans.length>0;

  // Sub-screens
  if(view==="apply") return<ApplyLoan db={db} customer={customer} onBack={()=>{setView(null);load();}} onSuccess={()=>{setView(null);load();}}/>;
  if(view==="loan"&&selected) return<CustomerLoanView loan={selected} onBack={()=>{setSelected(null);setView(null);}}/>;
  if(view==="appDetail"&&selected) return<CustomerAppDetail app={selected} onBack={()=>{setSelected(null);setView(null);}}/>;

  const nav=[{id:"home",icon:"🏠",label:"Home"},{id:"loans",icon:"💳",label:"My Loans"},{id:"profile",icon:"👤",label:"Profile"}];

  return(
    <div style={s.page}>
      <div style={{...s.header,background:`linear-gradient(90deg,${P},${PD})`}}>
        <div>
          <div style={{fontSize:13,color:W+"bb"}}>Welcome back,</div>
          <div style={{fontSize:17,fontWeight:700,color:W}}>{customer.name}</div>
        </div>
        <div style={{fontSize:24}}>💰</div>
      </div>

      <div style={{flex:1,overflowY:"auto",paddingBottom:80}}>
        {tab==="home"&&(
          <>
            {/* Hero card */}
            <div style={{margin:"16px 16px 10px",background:`linear-gradient(135deg,${P},${PD})`,borderRadius:20,padding:"20px 20px",color:W,boxShadow:`0 8px 24px ${P}44`}}>
              {hasActive?(
                <>
                  <div style={{fontSize:13,color:W+"bb",marginBottom:4}}>Active Loan</div>
                  <div style={{fontSize:28,fontWeight:800}}>₹{Number(activeLoans[0].amount).toLocaleString()}</div>
                  <div style={{fontSize:13,color:W+"cc",marginTop:4}}>{activeLoans[0].paid}/{activeLoans[0].months} payments done · {activeLoans[0].interest}% interest</div>
                  <button onClick={()=>{setSelected(activeLoans[0]);setView("loan");}} style={{background:W,color:P,border:"none",borderRadius:10,padding:"8px 16px",fontWeight:700,fontSize:13,cursor:"pointer",marginTop:12}}>View Details →</button>
                </>
              ):(
                <>
                  <div style={{fontSize:13,color:W+"bb",marginBottom:6}}>Need funds?</div>
                  <div style={{fontSize:24,fontWeight:800}}>Apply for a Loan</div>
                  <div style={{fontSize:13,color:W+"cc",marginTop:4}}>Quick approval • Low interest rates</div>
                  <button onClick={()=>setView("apply")} style={{background:W,color:P,border:"none",borderRadius:10,padding:"8px 16px",fontWeight:700,fontSize:13,cursor:"pointer",marginTop:12}}>Apply Now →</button>
                </>
              )}
            </div>

            {/* Pending applications */}
            {pendingApps.length>0&&(
              <>
                <div style={s.section}>⏳ Pending Applications</div>
                {pendingApps.map(a=>(
                  <div key={a.id} style={{...s.card,cursor:"pointer"}} onClick={()=>{setSelected(a);setView("appDetail");}}>
                    <div style={s.row}>
                      <div>
                        <div style={{fontWeight:700,fontSize:15}}>₹{Number(a.amount).toLocaleString()}</div>
                        <div style={{fontSize:12,color:M,marginTop:2}}>{a.purpose||"Personal Loan"} · {a.months} months · {fmtDate(a.created_at)}</div>
                      </div>
                      {badge(a.status)}
                    </div>
                  </div>
                ))}
              </>
            )}

            {/* Quick actions */}
            <div style={s.section}>Quick Actions</div>
            <div style={{display:"flex",gap:12,padding:"0 16px"}}>
              {[["📋","Apply Loan",()=>setView("apply")],["💳","My Loans",()=>setTab("loans")],["📞","Support",()=>{}]].map(([ic,lb,fn])=>(
                <div key={lb} onClick={fn} style={{flex:1,background:W,borderRadius:14,padding:"16px 8px",textAlign:"center",cursor:"pointer",boxShadow:"0 1px 4px rgba(0,0,0,.06)"}}>
                  <div style={{fontSize:24,marginBottom:6}}>{ic}</div>
                  <div style={{fontSize:12,color:T,fontWeight:600}}>{lb}</div>
                </div>
              ))}
            </div>

            {/* How it works */}
            <div style={s.section}>How It Works</div>
            <div style={s.card}>
              {[["1️⃣","Apply","Fill the loan form"],["2️⃣","Approve","We review & approve"],["3️⃣","Receive","Get funds instantly"],["4️⃣","Repay","Pay monthly EMI"]].map(([ic,t,d])=>(
                <div key={t} style={{display:"flex",gap:12,alignItems:"center",marginBottom:14}}>
                  <div style={{fontSize:22}}>{ic}</div>
                  <div><div style={{fontWeight:700,fontSize:14,color:T}}>{t}</div><div style={{fontSize:12,color:M}}>{d}</div></div>
                </div>
              ))}
            </div>
          </>
        )}

        {tab==="loans"&&(
          <>
            <div style={{padding:"20px 16px 8px"}}><div style={{fontSize:22,fontWeight:800}}>My Loans</div></div>
            {loading&&<div style={{textAlign:"center",padding:40,color:M}}>Loading...</div>}
            {!loading&&loans.length===0&&<div style={{textAlign:"center",padding:40}}><div style={{fontSize:40,marginBottom:8}}>💳</div><div style={{color:M}}>No loans yet.<br/>Apply for your first loan!</div><button style={{...s.btn(),width:"auto",padding:"10px 24px",marginTop:12}} onClick={()=>setView("apply")}>Apply Now</button></div>}
            {loans.map(l=>(
              <div key={l.id} style={{...s.card,cursor:"pointer"}} onClick={()=>{setSelected(l);setView("loan");}}>
                <div style={s.row}>
                  <div><div style={{fontWeight:700,fontSize:16}}>₹{Number(l.amount).toLocaleString()}</div><div style={{fontSize:12,color:M,marginTop:2}}>{l.interest}% · {l.months} months · {fmtDate(l.start_date)}</div></div>
                  {badge(l.status)}
                </div>
                <div style={{height:6,borderRadius:3,background:BR,marginTop:10}}>
                  <div style={{height:6,borderRadius:3,background:P,width:`${Math.min((l.paid/l.months)*100,100)}%`,transition:"width .3s"}}/>
                </div>
                <div style={{fontSize:11,color:M,marginTop:5}}>{l.paid}/{l.months} payments completed</div>
              </div>
            ))}
            {apps.filter(a=>a.status!=="pending"&&a.status!=="active").map(a=>(
              <div key={a.id} style={{...s.card,cursor:"pointer"}} onClick={()=>{setSelected(a);setView("appDetail");}}>
                <div style={s.row}>
                  <div><div style={{fontWeight:700,fontSize:16}}>₹{Number(a.amount).toLocaleString()}</div><div style={{fontSize:12,color:M,marginTop:2}}>{a.purpose||"Personal Loan"} · Applied {fmtDate(a.created_at)}</div></div>
                  {badge(a.status)}
                </div>
                {a.status==="rejected"&&a.reject_reason&&<div style={{fontSize:12,color:R,marginTop:8,background:LR,borderRadius:8,padding:"6px 10px"}}>{a.reject_reason}</div>}
              </div>
            ))}
          </>
        )}

        {tab==="profile"&&(
          <>
            <div style={{padding:"20px 16px 8px"}}><div style={{fontSize:22,fontWeight:800}}>Profile</div></div>
            <div style={{...s.card,textAlign:"center",padding:"24px"}}>
              <div style={{width:64,height:64,borderRadius:32,background:LG,margin:"0 auto 12px",display:"flex",alignItems:"center",justifyContent:"center",fontSize:28}}>👤</div>
              <div style={{fontSize:20,fontWeight:700,color:T}}>{customer.name}</div>
              <div style={{fontSize:14,color:M,marginTop:4}}>📞 {customer.phone}</div>
              {customer.address&&<div style={{fontSize:13,color:M,marginTop:4}}>📍 {customer.address}</div>}
              <div style={{fontSize:12,color:M,marginTop:6}}>Member since {fmtDate(customer.created_at)}</div>
            </div>
            <div style={s.card}>
              <div style={{...s.row,padding:"4px 0"}}>
                <span style={{fontSize:14,color:M}}>Total Applications</span>
                <span style={{fontSize:14,fontWeight:700}}>{apps.length}</span>
              </div>
              <div style={{height:1,background:BR,margin:"10px 0"}}/>
              <div style={{...s.row,padding:"4px 0"}}>
                <span style={{fontSize:14,color:M}}>Active Loans</span>
                <span style={{fontSize:14,fontWeight:700,color:P}}>{activeLoans.length}</span>
              </div>
              <div style={{height:1,background:BR,margin:"10px 0"}}/>
              <div style={{...s.row,padding:"4px 0"}}>
                <span style={{fontSize:14,color:M}}>Completed Loans</span>
                <span style={{fontSize:14,fontWeight:700}}>{loans.filter(l=>l.status==="paid").length}</span>
              </div>
            </div>
            <div style={{padding:"0 16px"}}><button style={s.btn("d")} onClick={onLogout}>Logout</button></div>
          </>
        )}
      </div>

      <div style={s.nav}>
        {nav.map(n=><div key={n.id} style={s.navItem(tab===n.id)} onClick={()=>setTab(n.id)}><span style={{fontSize:22}}>{n.icon}</span><span>{n.label}</span></div>)}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// APPLY LOAN
// ══════════════════════════════════════════════════════════════════════════════
function ApplyLoan({db,customer,onBack,onSuccess}){
  const[form,setForm]=useState({amount:"",purpose:"",months:"6"}),[loading,setLoading]=useState(false),[err,setErr]=useState(""),[done,setDone]=useState(false);
  const setF=k=>e=>setForm(f=>({...f,[k]:e.target.value}));
  const submit=async()=>{
    if(!form.amount){setErr("Enter loan amount.");return;}
    setLoading(true);setErr("");
    try{
      await db.insertApplication({customer_id:customer.id,customer_name:customer.name,phone:customer.phone,amount:+form.amount,purpose:form.purpose,months:+form.months,status:"pending"});
      setDone(true);setTimeout(onSuccess,2000);
    }catch(e){setErr("Submission failed. Try again.");}
    setLoading(false);
  };
  if(done)return<div style={{...s.page,alignItems:"center",justifyContent:"center",gap:14}}><div style={{fontSize:60}}>✅</div><div style={{fontSize:22,fontWeight:800,color:T}}>Application Submitted!</div><div style={{fontSize:14,color:M,textAlign:"center",padding:"0 32px"}}>We'll review your application and get back to you soon.</div></div>;
  return(
    <div style={s.page}>
      <div style={s.header}><button style={s.back} onClick={onBack}>←</button><div style={{fontSize:17,fontWeight:700}}>Apply for Loan</div><div/></div>
      <div style={{flex:1,overflowY:"auto",paddingBottom:24}}>
        <div style={{...s.card,background:LG,border:"none"}}>
          <div style={{fontSize:13,color:P,fontWeight:700,marginBottom:4}}>📋 Application for {customer.name}</div>
          <div style={{fontSize:12,color:M}}>Your application will be reviewed by our team.</div>
        </div>
        <div style={s.card}>
          {[["Loan Amount (₹)","amount","number","e.g. 25000"],["Purpose (optional)","purpose","text","e.g. Medical, Business"]].map(([l,k,t,p])=>(
            <div key={k} style={{marginBottom:16}}><div style={s.label}>{l}</div><input type={t} placeholder={p} value={form[k]} onChange={setF(k)} style={s.input}/></div>
          ))}
          <div style={{marginBottom:16}}>
            <div style={s.label}>Loan Duration</div>
            <select value={form.months} onChange={setF("months")} style={s.input}>
              {[3,6,9,12,18,24].map(m=><option key={m} value={m}>{m} months</option>)}
            </select>
          </div>
          {form.amount&&<div style={{background:LG,borderRadius:12,padding:"12px 14px",marginBottom:8}}>
            <div style={{fontSize:12,color:P,fontWeight:700,marginBottom:6}}>ESTIMATED (subject to approval)</div>
            <div style={{...s.row}}><span style={{fontSize:13,color:M}}>Amount</span><span style={{fontWeight:700,color:T}}>₹{Number(form.amount).toLocaleString()}</span></div>
            <div style={{...s.row,marginTop:6}}><span style={{fontSize:13,color:M}}>Duration</span><span style={{fontWeight:700,color:T}}>{form.months} months</span></div>
          </div>}
          {err&&<div style={{fontSize:13,color:R,marginBottom:8}}>{err}</div>}
          <button style={s.btn()} onClick={submit} disabled={loading}>{loading?"Submitting...":"Submit Application"}</button>
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// CUSTOMER LOAN VIEW
// ══════════════════════════════════════════════════════════════════════════════
function CustomerLoanView({loan,onBack}){
  const emi=calcEMI(loan.amount,loan.interest,loan.months);
  const paid=(loan.payments||[]).reduce((s,p)=>s+p,0);
  const pct=Math.round((loan.paid/loan.months)*100);
  return(
    <div style={s.page}>
      <div style={s.header}><button style={s.back} onClick={onBack}>←</button><div style={{fontSize:17,fontWeight:700}}>Loan Details</div>{badge(loan.status)}</div>
      <div style={{flex:1,overflowY:"auto",paddingBottom:24}}>
        {/* Hero */}
        <div style={{margin:"16px",background:`linear-gradient(135deg,${P},${PD})`,borderRadius:20,padding:"20px",color:W}}>
          <div style={{fontSize:13,color:W+"bb"}}>Total Loan Amount</div>
          <div style={{fontSize:32,fontWeight:800}}>₹{Number(loan.amount).toLocaleString()}</div>
          <div style={{fontSize:13,color:W+"cc",marginTop:4}}>{loan.interest}% annual interest · {loan.months} months</div>
          <div style={{background:W+"33",borderRadius:8,height:8,marginTop:16}}>
            <div style={{background:W,borderRadius:8,height:8,width:`${pct}%`,transition:"width .3s"}}/>
          </div>
          <div style={{fontSize:12,color:W+"aa",marginTop:6}}>{pct}% repaid · {loan.paid}/{loan.months} EMIs done</div>
        </div>
        {/* Stats */}
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,padding:"0 16px"}}>
          {[["Monthly EMI",`₹${emi.toFixed(0)}`,P],["Amount Paid",`₹${paid.toFixed(0)}`,P],["Remaining",`₹${Math.max(0,emi*loan.months-paid).toFixed(0)}`,O],["Next Due",loan.status!=="paid"?nextDue(loan.start_date,loan.paid):"—",T]].map(([k,v,c])=>(
            <div key={k} style={{background:W,borderRadius:14,padding:"14px",boxShadow:"0 1px 4px rgba(0,0,0,.06)"}}>
              <div style={{fontSize:11,color:M,fontWeight:600,marginBottom:4}}>{k}</div>
              <div style={{fontSize:16,fontWeight:800,color:c}}>{v}</div>
            </div>
          ))}
        </div>
        {/* Repayment schedule */}
        <div style={s.section}>Repayment Schedule</div>
        {Array.from({length:loan.months},(_,i)=>{
          const done=i<loan.paid;
          const date=new Date(loan.start_date);date.setMonth(date.getMonth()+i+1);
          return(
            <div key={i} style={{...s.card,margin:"6px 16px",padding:"12px 16px",display:"flex",justifyContent:"space-between",alignItems:"center",opacity:done?1:.7}}>
              <div>
                <div style={{fontSize:14,fontWeight:600,color:T}}>EMI {i+1}</div>
                <div style={{fontSize:12,color:M}}>{fmtDate(date.toISOString())}</div>
              </div>
              <div style={{textAlign:"right"}}>
                <div style={{fontSize:14,fontWeight:700,color:done?P:T}}>₹{emi.toFixed(0)}</div>
                <div style={{fontSize:11,color:done?P:M}}>{done?"✓ Paid":"Pending"}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CustomerAppDetail({app,onBack}){
  return(
    <div style={s.page}>
      <div style={s.header}><button style={s.back} onClick={onBack}>←</button><div style={{fontSize:17,fontWeight:700}}>Application</div>{badge(app.status)}</div>
      <div style={{flex:1,padding:"16px"}}>
        <div style={s.card}>
          {[["Amount Requested",`₹${Number(app.amount).toLocaleString()}`],["Purpose",app.purpose||"Personal Loan"],["Duration",`${app.months} months`],["Applied On",fmtDate(app.created_at)],["Status",app.status.toUpperCase()]].map(([k,v])=>(
            <div key={k} style={{...s.row,padding:"8px 0",borderBottom:`1px solid ${BR}`}}>
              <span style={{fontSize:13,color:M}}>{k}</span><span style={{fontSize:13,fontWeight:700,color:T}}>{v}</span>
            </div>
          ))}
        </div>
        {app.status==="approved"&&<div style={{...s.card,background:LG,border:`1px solid ${P}44`}}><div style={{fontSize:14,color:P,fontWeight:700,marginBottom:4}}>🎉 Approved!</div><div style={{fontSize:13,color:M}}>Approved amount: ₹{Number(app.amount_approved).toLocaleString()} at {app.interest}% interest.</div></div>}
        {app.status==="rejected"&&<div style={{...s.card,background:LR,border:`1px solid ${R}44`}}><div style={{fontSize:14,color:R,fontWeight:700,marginBottom:4}}>Application Rejected</div><div style={{fontSize:13,color:M}}>{app.reject_reason||"Your application did not meet our criteria."}</div></div>}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// ADMIN LOGIN
// ══════════════════════════════════════════════════════════════════════════════
function AdminLogin({db,onBack,onSuccess}){
  const[pw,setPw]=useState(""),[loading,setLoading]=useState(false),[err,setErr]=useState("");
  const login=async()=>{
    setLoading(true);setErr("");
    try{const cfg=await db.getConfig();if(cfg[0]?.admin_password===pw){onSuccess(cfg[0]);}else{setErr("Incorrect password.");}}
    catch(e){setErr("Login failed.");}
    setLoading(false);
  };
  return(
    <div style={{...s.page,background:`linear-gradient(160deg,#1E293B,#0F172A)`}}>
      <div style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:"0 24px 40px"}}>
        <div style={{fontSize:52,marginBottom:12}}>🔐</div>
        <div style={{fontSize:24,fontWeight:800,color:W,marginBottom:4}}>Admin Access</div>
        <div style={{fontSize:14,color:W+"66",marginBottom:32}}>Full owner dashboard</div>
        <div style={{width:"100%",background:W,borderRadius:20,padding:"24px 20px"}}>
          <div style={s.label}>Admin Password</div>
          <input type="password" placeholder="Enter password" value={pw} onChange={e=>setPw(e.target.value)} onKeyDown={e=>e.key==="Enter"&&login()} style={s.input}/>
          <div style={{fontSize:12,color:M,marginTop:6}}>Default password: admin123 (change in Supabase)</div>
          {err&&<div style={{fontSize:13,color:R,marginTop:8}}>{err}</div>}
          <button style={s.btn()} onClick={login} disabled={loading}>{loading?"Verifying...":"Login as Admin"}</button>
          <button style={{...s.btn("w"),border:`1px solid ${BR}`}} onClick={onBack}>← Back</button>
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// ADMIN DASHBOARD
// ══════════════════════════════════════════════════════════════════════════════
function AdminDashboard({db,config,onLogout}){
  const[tab,setTab]=useState("dash"),[apps,setApps]=useState([]),[loans,setLoans]=useState([]),[loading,setLoading]=useState(true),[sel,setSel]=useState(null),[view,setView]=useState(null);

  const load=useCallback(async()=>{
    setLoading(true);
    try{const[a,l]=await Promise.all([db.getApplications(),db.getLoans()]);setApps(a);setLoans(l);}catch(e){}
    setLoading(false);
  },[db]);
  useEffect(()=>{load();},[load]);

  const pending=apps.filter(a=>a.status==="pending");
  const totalLent=loans.reduce((s,l)=>s+Number(l.amount),0);
  const totalEarned=loans.reduce((s,l)=>s+(calcEMI(l.amount,l.interest,l.months)*l.months-Number(l.amount)),0);
  const activeLoans=loans.filter(l=>l.status==="active"||l.status==="overdue");

  if(view==="appReview"&&sel)return<AdminAppReview db={db} app={sel} onBack={()=>{setSel(null);setView(null);load();}} config={config}/>;
  if(view==="loanDetail"&&sel)return<AdminLoanDetail db={db} loan={sel} onBack={()=>{setSel(null);setView(null);load();}}/>;

  const nav=[{id:"dash",icon:"📊",label:"Dashboard"},{id:"apps",icon:"📋",label:"Applications"},{id:"loans",icon:"💰",label:"Loans"}];

  return(
    <div style={s.page}>
      <div style={{...s.header,background:"#1E293B"}}>
        <div>
          <div style={{fontSize:13,color:W+"55"}}>Admin Panel</div>
          <div style={{fontSize:17,fontWeight:700,color:W}}>{config?.app_name||"LendTrack"}</div>
        </div>
        <div style={{display:"flex",alignItems:"center",gap:10}}>
          {pending.length>0&&<div style={{background:R,color:W,borderRadius:20,padding:"2px 8px",fontSize:12,fontWeight:700}}>{pending.length}</div>}
          <button onClick={load} style={{background:"none",border:"none",color:W+"66",cursor:"pointer",fontSize:18}}>↻</button>
          <button onClick={onLogout} style={{background:"none",border:"none",color:W+"44",cursor:"pointer",fontSize:13}}>Exit</button>
        </div>
      </div>

      <div style={{flex:1,overflowY:"auto",paddingBottom:80}}>
        {tab==="dash"&&(
          <>
            <div style={{padding:"16px 16px 8px"}}><div style={{fontSize:22,fontWeight:800}}>Overview</div></div>
            {/* Stats */}
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,padding:"0 16px"}}>
              {[["💰","Total Lent",`₹${(totalLent/1000).toFixed(1)}K`,P],["📈","Interest Earned",`₹${totalEarned.toFixed(0)}`,P],["⏳","Pending",pending.length,O],["✅","Active Loans",activeLoans.length,P]].map(([ic,l,v,c])=>(
                <div key={l} style={{background:W,borderRadius:16,padding:"16px",boxShadow:"0 1px 4px rgba(0,0,0,.06)"}}>
                  <div style={{fontSize:24,marginBottom:6}}>{ic}</div>
                  <div style={{fontSize:22,fontWeight:800,color:c}}>{v}</div>
                  <div style={{fontSize:12,color:M,marginTop:2}}>{l}</div>
                </div>
              ))}
            </div>
            {/* Pending alerts */}
            {pending.length>0&&(
              <>
                <div style={s.section}>🔔 Needs Your Attention</div>
                {pending.slice(0,3).map(a=>(
                  <div key={a.id} style={{...s.card,cursor:"pointer",border:`1px solid ${O}44`,background:LO}} onClick={()=>{setSel(a);setView("appReview");}}>
                    <div style={s.row}>
                      <div>
                        <div style={{fontWeight:700,fontSize:15}}>{a.customer_name}</div>
                        <div style={{fontSize:12,color:M,marginTop:2}}>₹{Number(a.amount).toLocaleString()} · {a.months}M · {a.purpose||"Personal"}</div>
                      </div>
                      <div style={{textAlign:"right"}}>
                        {badge("pending")}
                        <div style={{fontSize:11,color:M,marginTop:4}}>{fmtDate(a.created_at)}</div>
                      </div>
                    </div>
                  </div>
                ))}
                {pending.length>3&&<div style={{textAlign:"center",fontSize:13,color:P,cursor:"pointer",padding:"8px",fontWeight:600}} onClick={()=>setTab("apps")}>View all {pending.length} pending →</div>}
              </>
            )}
            {/* Recent loans */}
            <div style={s.section}>Recent Active Loans</div>
            {activeLoans.slice(0,3).map(l=>(
              <div key={l.id} style={{...s.card,cursor:"pointer"}} onClick={()=>{setSel(l);setView("loanDetail");}}>
                <div style={s.row}>
                  <div>
                    <div style={{fontWeight:700,fontSize:15}}>{l.customer_name}</div>
                    <div style={{fontSize:12,color:M,marginTop:2}}>₹{Number(l.amount).toLocaleString()} · {l.interest}% · {l.paid}/{l.months} paid</div>
                  </div>
                  {badge(l.status)}
                </div>
                <div style={{height:5,borderRadius:3,background:BR,marginTop:8}}>
                  <div style={{height:5,borderRadius:3,background:P,width:`${Math.min((l.paid/l.months)*100,100)}%`}}/>
                </div>
              </div>
            ))}
          </>
        )}

        {tab==="apps"&&(
          <>
            <div style={{padding:"16px 16px 8px"}}><div style={{fontSize:22,fontWeight:800}}>Applications</div></div>
            {loading&&<div style={{textAlign:"center",padding:40,color:M}}>Loading...</div>}
            {!loading&&apps.length===0&&<div style={{textAlign:"center",padding:40,color:M}}>No applications yet.</div>}
            {apps.map(a=>(
              <div key={a.id} style={{...s.card,cursor:"pointer"}} onClick={()=>{setSel(a);setView("appReview");}}>
                <div style={s.row}>
                  <div>
                    <div style={{fontWeight:700,fontSize:15}}>{a.customer_name}</div>
                    <div style={{fontSize:12,color:M,marginTop:2}}>₹{Number(a.amount).toLocaleString()} · {a.months}M · {a.purpose||"Personal"}</div>
                    <div style={{fontSize:11,color:M,marginTop:2}}>{fmtDate(a.created_at)}</div>
                  </div>
                  {badge(a.status)}
                </div>
              </div>
            ))}
          </>
        )}

        {tab==="loans"&&(
          <>
            <div style={{padding:"16px 16px 8px"}}><div style={{fontSize:22,fontWeight:800}}>All Loans</div></div>
            {loading&&<div style={{textAlign:"center",padding:40,color:M}}>Loading...</div>}
            {loans.map(l=>(
              <div key={l.id} style={{...s.card,cursor:"pointer"}} onClick={()=>{setSel(l);setView("loanDetail");}}>
                <div style={s.row}>
                  <div>
                    <div style={{fontWeight:700,fontSize:15}}>{l.customer_name}</div>
                    <div style={{fontSize:12,color:M,marginTop:2}}>₹{Number(l.amount).toLocaleString()} · {l.interest}% · {l.months}M</div>
                    <div style={{fontSize:11,color:M,marginTop:2}}>{l.paid}/{l.months} payments · ₹{((loan=>{const e=calcEMI(loan.amount,loan.interest,loan.months);return(loan.payments||[]).reduce((s,p)=>s+p,0).toFixed(0);})(l))} collected</div>
                  </div>
                  {badge(l.status)}
                </div>
                <div style={{height:5,borderRadius:3,background:BR,marginTop:8}}>
                  <div style={{height:5,borderRadius:3,background:l.status==="paid"?M:P,width:`${Math.min((l.paid/l.months)*100,100)}%`}}/>
                </div>
              </div>
            ))}
          </>
        )}
      </div>

      <div style={s.nav}>
        {nav.map(n=><div key={n.id} style={s.navItem(tab===n.id)} onClick={()=>setTab(n.id)}><span style={{fontSize:22}}>{n.icon}</span><span>{n.label}</span></div>)}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// ADMIN APP REVIEW
// ══════════════════════════════════════════════════════════════════════════════
function AdminAppReview({db,app,onBack,config}){
  const[interest,setInterest]=useState(String(config?.default_interest||5)),[amount,setAmount]=useState(String(app.amount)),[reason,setReason]=useState(""),[loading,setLoading]=useState(false),[done,setDone]=useState(""),[err,setErr]=useState("");

  const approve=async()=>{
    setLoading(true);setErr("");
    try{
      await db.updateApplication(app.id,{status:"approved",interest:+interest,amount_approved:+amount});
      await db.insertLoan({application_id:app.id,customer_id:app.customer_id,customer_name:app.customer_name,phone:app.phone,amount:+amount,interest:+interest,months:app.months,start_date:new Date().toISOString().split("T")[0],paid:0,status:"active",payments:[]});
      setDone("approved");
    }catch(e){setErr("Action failed.");}
    setLoading(false);
  };
  const reject=async()=>{
    if(!reason){setErr("Please enter a reason for rejection.");return;}
    setLoading(true);setErr("");
    try{await db.updateApplication(app.id,{status:"rejected",reject_reason:reason});setDone("rejected");}
    catch(e){setErr("Action failed.");}
    setLoading(false);
  };

  if(done)return(
    <div style={{...s.page,alignItems:"center",justifyContent:"center",gap:14}}>
      <div style={{fontSize:60}}>{done==="approved"?"✅":"❌"}</div>
      <div style={{fontSize:22,fontWeight:800,color:T}}>{done==="approved"?"Loan Approved!":"Application Rejected"}</div>
      <button style={{...s.btn(),width:"auto",padding:"10px 24px"}} onClick={onBack}>← Back</button>
    </div>
  );

  return(
    <div style={s.page}>
      <div style={s.header}><button style={s.back} onClick={onBack}>←</button><div style={{fontSize:17,fontWeight:700}}>Review Application</div>{badge(app.status)}</div>
      <div style={{flex:1,overflowY:"auto",paddingBottom:24}}>
        <div style={s.card}>
          <div style={{fontWeight:700,fontSize:16,marginBottom:12}}>Applicant Details</div>
          {[["Name",app.customer_name],["Phone",app.phone],["Amount Requested",`₹${Number(app.amount).toLocaleString()}`],["Purpose",app.purpose||"Personal Loan"],["Duration",`${app.months} months`],["Applied",fmtDate(app.created_at)]].map(([k,v])=>(
            <div key={k} style={{...s.row,padding:"6px 0",borderBottom:`1px solid ${BR}`}}>
              <span style={{fontSize:13,color:M}}>{k}</span><span style={{fontSize:13,fontWeight:600,color:T}}>{v}</span>
            </div>
          ))}
        </div>

        {app.status==="pending"&&(
          <>
            <div style={s.card}>
              <div style={{fontWeight:700,fontSize:15,marginBottom:12,color:P}}>✅ Approve Loan</div>
              <div style={{marginBottom:12}}><div style={s.label}>Approved Amount (₹)</div><input type="number" value={amount} onChange={e=>setAmount(e.target.value)} style={s.input}/></div>
              <div style={{marginBottom:4}}><div style={s.label}>Interest Rate (%)</div><input type="number" value={interest} onChange={e=>setInterest(e.target.value)} style={s.input}/></div>
              {amount&&interest&&<div style={{background:LG,borderRadius:10,padding:"10px 12px",marginTop:10}}>
                <div style={{fontSize:12,color:P,fontWeight:700,marginBottom:4}}>LOAN PREVIEW</div>
                {(()=>{const emi=calcEMI(+amount,+interest,app.months);return[["Monthly EMI",`₹${emi.toFixed(0)}`],["Total Repayment",`₹${(emi*app.months).toFixed(0)}`],["Your Earnings",`₹${(emi*app.months-+amount).toFixed(0)}`]].map(([k,v])=><div key={k} style={{...s.row,marginBottom:4}}><span style={{fontSize:12,color:M}}>{k}</span><span style={{fontSize:13,fontWeight:700,color:T}}>{v}</span></div>);})()}
              </div>}
              <button style={s.btn()} onClick={approve} disabled={loading}>{loading?"Processing...":"✅ Approve & Disburse"}</button>
            </div>

            <div style={s.card}>
              <div style={{fontWeight:700,fontSize:15,marginBottom:12,color:R}}>❌ Reject Application</div>
              <div style={s.label}>Reason for Rejection</div>
              <input placeholder="e.g. Insufficient credit history" value={reason} onChange={e=>setReason(e.target.value)} style={s.input}/>
              <button style={s.btn("d")} onClick={reject} disabled={loading}>{loading?"Processing...":"Reject Application"}</button>
            </div>
          </>
        )}

        {app.status!=="pending"&&(
          <div style={{...s.card,background:app.status==="approved"?LG:LR}}>
            <div style={{fontSize:14,fontWeight:700,color:app.status==="approved"?P:R,marginBottom:4}}>{app.status==="approved"?"✅ Approved":"❌ Rejected"}</div>
            {app.status==="approved"&&<div style={{fontSize:13,color:M}}>Amount: ₹{Number(app.amount_approved).toLocaleString()} · {app.interest}% interest</div>}
            {app.status==="rejected"&&<div style={{fontSize:13,color:M}}>{app.reject_reason}</div>}
          </div>
        )}
        {err&&<div style={{padding:"0 16px",fontSize:13,color:R}}>{err}</div>}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// ADMIN LOAN DETAIL
// ══════════════════════════════════════════════════════════════════════════════
function AdminLoanDetail({db,loan,onBack}){
  const[l,setL]=useState(loan),[saving,setSaving]=useState(false);
  const emi=calcEMI(l.amount,l.interest,l.months);
  const totalPaid=(l.payments||[]).reduce((s,p)=>s+p,0);
  const pct=Math.round((l.paid/l.months)*100);

  const recordPayment=async()=>{
    setSaving(true);
    const newPaid=l.paid+1;
    const u=await db.updateLoan(l.id,{paid:newPaid,payments:[...(l.payments||[]),emi],status:newPaid>=l.months?"paid":"active"});
    setL(u);setSaving(false);
  };

  return(
    <div style={s.page}>
      <div style={s.header}><button style={s.back} onClick={onBack}>←</button><div style={{fontSize:17,fontWeight:700}}>{l.customer_name}</div>{badge(l.status)}</div>
      <div style={{flex:1,overflowY:"auto",paddingBottom:24}}>
        <div style={{margin:"16px",background:`linear-gradient(135deg,#1E293B,#0F172A)`,borderRadius:20,padding:"20px",color:W}}>
          <div style={{fontSize:13,color:W+"66"}}>Loan Amount</div>
          <div style={{fontSize:32,fontWeight:800}}>₹{Number(l.amount).toLocaleString()}</div>
          <div style={{fontSize:13,color:W+"88",marginTop:4}}>{l.interest}% · {l.months} months · {l.customer_name}</div>
          <div style={{background:W+"22",borderRadius:6,height:6,marginTop:14}}>
            <div style={{background:P,borderRadius:6,height:6,width:`${pct}%`}}/>
          </div>
          <div style={{fontSize:12,color:W+"66",marginTop:6}}>{pct}% repaid</div>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,padding:"0 16px"}}>
          {[["EMI",`₹${emi.toFixed(0)}`,P],["Collected",`₹${totalPaid.toFixed(0)}`,P],["Remaining",`₹${Math.max(0,emi*l.months-totalPaid).toFixed(0)}`,O],["Phone",l.phone,T]].map(([k,v,c])=>(
            <div key={k} style={{background:W,borderRadius:14,padding:"14px",boxShadow:"0 1px 4px rgba(0,0,0,.06)"}}>
              <div style={{fontSize:11,color:M,fontWeight:600,marginBottom:4}}>{k}</div>
              <div style={{fontSize:15,fontWeight:800,color:c}}>{v}</div>
            </div>
          ))}
        </div>
        <div style={s.section}>Payment History</div>
        {(l.payments||[]).length===0&&<div style={{padding:"0 16px 8px",fontSize:13,color:M}}>No payments yet.</div>}
        {(l.payments||[]).map((p,i)=>(
          <div key={i} style={{...s.card,margin:"6px 16px",padding:"12px 16px",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
            <div><div style={{fontSize:14,fontWeight:600}}>Payment {i+1}</div><div style={{fontSize:11,color:M}}>Month {i+1}</div></div>
            <div style={{fontSize:14,fontWeight:700,color:P}}>₹{Number(p).toFixed(0)}</div>
          </div>
        ))}
        {l.status!=="paid"&&l.paid<l.months&&(
          <div style={{padding:"8px 16px 16px"}}>
            <button style={{...s.btn(),opacity:saving?0.5:1}} onClick={recordPayment} disabled={saving}>
              {saving?"Recording...":"✓ Record Payment — ₹"+emi.toFixed(0)}
            </button>
          </div>
        )}
        {l.status==="paid"&&<div style={{...s.card,background:LG,textAlign:"center"}}><div style={{fontSize:24,marginBottom:4}}>🎉</div><div style={{fontWeight:700,color:P}}>Fully Repaid!</div></div>}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// ROOT APP
// ══════════════════════════════════════════════════════════════════════════════
export default function App(){
  const[db,setDb]=useState(null),[mode,setMode]=useState("landing"),[customer,setCustomer]=useState(null),[adminConfig,setAdminConfig]=useState(null),[config,setConfig]=useState(null);

  const handleConnect=async(dbInstance)=>{
    setDb(dbInstance);
    try{const cfg=await dbInstance.getConfig();setConfig(cfg[0]);}catch(e){}
  };

  if(!db)return<SetupScreen onConnect={handleConnect}/>;
  if(mode==="landing")return<LandingScreen config={config} onCustomer={m=>setMode(m==="register"?"register":"login")} onAdmin={()=>setMode("adminLogin")}/>;
  if(mode==="register")return<CustomerRegister db={db} onBack={()=>setMode("landing")} onLogin={()=>setMode("login")} onSuccess={c=>{setCustomer(c);setMode("customer");}}/>;
  if(mode==="login")return<CustomerLogin db={db} onBack={()=>setMode("landing")} onRegister={()=>setMode("register")} onSuccess={c=>{setCustomer(c);setMode("customer");}}/>;
  if(mode==="customer"&&customer)return<CustomerHome db={db} customer={customer} onLogout={()=>{setCustomer(null);setMode("landing");}}/>;
  if(mode==="adminLogin")return<AdminLogin db={db} onBack={()=>setMode("landing")} onSuccess={cfg=>{setAdminConfig(cfg);setMode("admin");}}/>;
  if(mode==="admin")return<AdminDashboard db={db} config={adminConfig||config} onLogout={()=>setMode("landing")}/>;
  return<LandingScreen config={config} onCustomer={m=>setMode(m==="register"?"register":"login")} onAdmin={()=>setMode("adminLogin")}/>;
}

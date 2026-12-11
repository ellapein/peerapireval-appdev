const {PGlite}=require('@electric-sql/pglite');const fs=require('fs');
(async()=>{
const db=new PGlite();
await db.exec(`create publication supabase_realtime; create role anon nologin; create role authenticated nologin;
create schema auth; create table auth.users(id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
grant usage on schema auth to anon, authenticated; grant usage on schema public to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
grant select on auth.users to authenticated;`);
await db.exec(fs.readFileSync(require('path').join(__dirname,'..','schema.sql'),'utf8'));
console.log('schema loaded');
let pass=0,fail=0;
const ok=(n,c,extra='')=>{ if(c){pass++;console.log('PASS',n)}else{fail++;console.log('FAIL',n,extra)} };
const as=async(uid,sql,params)=>{ // run as a logged-in user; returns {rows} or {err}
  await db.exec(`reset role; select set_config('request.jwt.claim.sub','${uid||''}',false); set role ${uid?'authenticated':'anon'};`);
  try{ const r=await db.query(sql,params); return {rows:r.rows,n:r.affectedRows}; }catch(e){ return {err:e.message}; }
  finally{ await db.exec('reset role;'); }
};
const su=(s,p)=>db.query(s,p);
// ---- bootstrap
await su(`insert into adviser_invites(email) values ('adviser@sorsu.edu.ph')`);
const signup=async(email,meta)=>{ const r=await su(`insert into auth.users(email,raw_user_meta_data) values ($1,$2) returning id`,[email,meta]); return r.rows[0].id; };
let adv=await signup('adviser@sorsu.edu.ph',{role:'adviser',name:'Prof Adviser'});
ok('approved adviser can register',!!adv);
let bad; try{ await signup('fake@sorsu.edu.ph',{role:'adviser',name:'Fake Adviser'}); bad=false;}catch(e){bad=e.message.includes('not approved')}
ok('unapproved adviser email is refused',bad);
await su(`insert into teams(code,name,project,adviser_id) values ('CAP-ALPHA','Team Alpha','Health Records Portal',$1)`,[adv]);
await su(`insert into teams(code,name,project,adviser_id) values ('CAP-BRAVO','Team Bravo','Equipment System',$1)`,[adv]);
try{ await signup('x@s.ph',{role:'student',name:'No Team',student_id:'2026-9999',team_code:'NOPE-1'}); bad=false;}catch(e){bad=e.message.includes('team code')}
ok('student with unknown team code is refused',bad);
const A=await signup('a@s.ph',{role:'student',name:'Ana Reyes',student_id:'2026-0001',team_code:'cap-alpha'});
const B=await signup('b@s.ph',{role:'student',name:'Ben Cruz',student_id:'2026-0002',team_code:'CAP-ALPHA'});
const C=await signup('c@s.ph',{role:'student',name:'Cara Lim',student_id:'2026-0003',team_code:'CAP-ALPHA'});
const D=await signup('d@s.ph',{role:'student',name:'Dan Ong',student_id:'2026-0004',team_code:'CAP-BRAVO'});
const adv2=await (async()=>{await su(`insert into adviser_invites(email) values ('adv2@sorsu.edu.ph')`);return signup('adv2@sorsu.edu.ph',{role:'adviser',name:'Other Adviser'})})();
const ev=(from,to,r=4,s='Works hard and helps the whole team every week.',i='Can start earlier on the documentation tasks.')=>[`insert into evaluations(evaluator_id,evaluatee_id,term,team_id,contribution,quality,communication,teamwork,reliability,initiative,strengths,improvements) values ($1,$2,'Midterm','CAP-ALPHA',${r},${r},${r},${r},${r},${r},$3,$4)`,[from,to,s,i]];
let r;
r=await as(A,...ev(A,B)); ok('student evaluates a teammate',!r.err,r.err);
r=await as(A,...ev(A,A)); ok('student cannot evaluate himself/herself',!!r.err);
r=await as(A,...ev(A,D)); ok('student cannot evaluate a person in another team',!!r.err);
r=await as(B,...ev(A,C)); ok('student cannot write as someone else',!!r.err);
r=await as(A,...ev(A,C,6)); ok('rating of 6 is refused',!!r.err);
r=await as(A,...ev(A,C,4,'too short','Can start earlier on the documentation tasks.')); ok('comment shorter than 20 characters is refused',!!r.err);
r=await as(A,...ev(A,B)); ok('a second evaluation of the same teammate and period is refused',!!r.err);
await as(B,...ev(B,A,3));
r=await as(A,`select evaluator_id, evaluatee_id from evaluations`); ok('author sees only own evaluation (1 row)',r.rows&&r.rows.length===1&&r.rows[0].evaluator_id===A,JSON.stringify(r));
r=await as(B,`select * from evaluations where evaluatee_id=$1`,[B]); ok('evaluated student cannot read what teammates wrote about him/her',r.rows&&r.rows.length===0,JSON.stringify(r));
r=await as(A,`select * from evaluations where evaluatee_id=$1`,[A]); ok('A cannot read the evaluation B wrote about A',r.rows&&r.rows.length===0);
r=await as(C,`select * from evaluations`); ok('student with no evaluations sees none',r.rows&&r.rows.length===0);
r=await as(adv,`select * from evaluations`); ok('owning adviser reads all evaluations of the team (2 rows)',r.rows&&r.rows.length===2);
r=await as(adv2,`select * from evaluations`); ok('another adviser reads none',r.rows&&r.rows.length===0);
r=await as(null,`select * from evaluations`); ok('guest cannot read evaluations',!!r.err||r.rows.length===0);
r=await as(A,`update evaluations set quality=5, improvements='Updated: please share the task list with everyone.' where evaluator_id=$1 and evaluatee_id=$2`,[A,B]); ok('author edits own evaluation',!r.err&&r.n===1,JSON.stringify(r));
r=await as(A,`update evaluations set evaluatee_id=$1 where evaluator_id=$2`,[C,A]); ok('cannot change who is evaluated (column not allowed)',!!r.err);
r=await as(B,`update evaluations set quality=1 where evaluator_id=$1`,[A]); ok('cannot edit someone else\'s evaluation',r.n===0||!!r.err);
r=await as(B,`delete from evaluations where evaluator_id=$1`,[A]); ok('cannot delete someone else\'s evaluation',r.n===0||!!r.err);
r=await as(A,`delete from evaluations where evaluator_id=$1 and evaluatee_id=$2`,[A,B]); ok('author deletes own evaluation',!r.err&&r.n===1);
// profiles
r=await as(A,`update profiles set role='adviser' where id=$1`,[A]); ok('student cannot make himself/herself an adviser',!!r.err);
r=await as(A,`update profiles set team_id='CAP-BRAVO' where id=$1`,[A]); ok('student cannot switch teams directly',!!r.err);
r=await as(A,`update profiles set name='Ana R. Reyes', project_role='Frontend Developer' where id=$1`,[A]); ok('student edits own name and project role',!r.err&&r.n===1);
r=await as(A,`select name from profiles`); ok('student sees teammates (3) but not other teams',r.rows&&r.rows.length===3,JSON.stringify(r.rows));
r=await as(adv,`select name from profiles`); ok('adviser sees all members of own teams (incl. self)',r.rows&&r.rows.length===5,JSON.stringify(r.rows));
r=await as(null,`select * from profiles`); ok('guest cannot read profiles',!!r.err||r.rows.length===0);
// teams
r=await as(A,`insert into teams(code,name,project,adviser_id) values ('HACK-001','Hack','Hack',$1)`,[A]); ok('student cannot create a team',!!r.err);
r=await as(A,`select code from teams`); ok('student sees only own team',r.rows&&r.rows.length===1&&r.rows[0].code==='CAP-ALPHA');
r=await as(adv2,`select code from teams`); ok('other adviser sees no teams of this adviser',r.rows&&r.rows.length===0);
r=await as(adv,`update teams set name='Team Alpha 2', midterm_deadline=now()+interval '2 day' where code='CAP-ALPHA'`); ok('adviser edits team and sets deadline',!r.err&&r.n===1,JSON.stringify(r));
r=await as(adv,`update teams set code='NEW-CODE' where code='CAP-ALPHA'`); ok('team code cannot be changed',!!r.err);
r=await as(null,`select team_exists('CAP-ALPHA') as e`); ok('guest can check a team code exists (for sign-up)',r.rows&&r.rows[0].e===true,JSON.stringify(r));
r=await as(null,`select * from adviser_invites`); ok('guest cannot read adviser invites',!!r.err);
r=await as(A,`select * from adviser_invites`); ok('student cannot read adviser invites',!r.err&&r.rows.length===0||!!r.err);
r=await as(adv,`insert into adviser_invites(email,added_by) values ('new@sorsu.edu.ph',$1)`,[adv]); ok('adviser approves another adviser email',!r.err,r.err);
// join / remove
const E=await signup('e@s.ph',{}); // google-style sign up, no profile yet
r=await as(E,`select complete_profile('student','Eli Tan','2026-0005','CAP-BRAVO',null)`); ok('Google user completes profile with team code',!r.err,r.err);
r=await as(E,`select join_team('CAP-ALPHA')`); ok('student already in a team cannot join another',!!r.err);
r=await as(A,`select remove_member($1)`,[B]); ok('student cannot remove a member',!!r.err);
await as(B,...ev(B,A,3));
r=await as(adv,`select remove_member($1)`,[B]); ok('adviser removes a member',!r.err,r.err);
r=await su(`select count(*)::int c from evaluations where evaluator_id=$1 or evaluatee_id=$1`,[B]); ok('removing a member deletes their evaluations',r.rows[0].c===0);
r=await su(`select team_id from profiles where id=$1`,[B]); ok('removed member has no team',r.rows[0].team_id===null);
r=await as(B,`select join_team('cap-alpha')`); ok('removed student can join again with the code',!r.err,r.err);
// grades
r=await as(adv,`insert into grade_configs(team_id,term,adviser_id,team_grade,peer_weight,passing_grade) values ('CAP-ALPHA','Midterm',$1,88,20,75)`,[adv]); ok('adviser saves grade settings',!r.err,r.err);
r=await as(A,`select * from grade_configs`); ok('student cannot read grade settings',r.rows&&r.rows.length===0||!!r.err);
r=await as(adv,`insert into grade_configs(team_id,term,adviser_id,team_grade,peer_weight,passing_grade) values ('CAP-ALPHA','Final',$1,88,150,75)`,[adv]); ok('peer weight above 100 is refused',!!r.err);
r=await as(A,`insert into grade_history(user_id,semester,course_code,grade_percent,ph_grade,order_index) values ($1,'1st Sem 2025-2026','IT 201',92.5,'1.50',1)`,[A]); ok('student adds a previous grade',!r.err,r.err);
r=await as(adv,`select * from grade_history`); ok('adviser reads grade history of own team',r.rows&&r.rows.length===1);
r=await as(C,`select * from grade_history`); ok('other student cannot read it',r.rows&&r.rows.length===0);
// audit
r=await as(A,`insert into audit_logs(actor_id,actor_name,actor_role,adviser_id,team_id,term,action) values ($1,'Ana','student',$2,'CAP-ALPHA','Midterm','evaluation_submitted')`,[A,adv]); ok('student writes an audit entry for own team',!r.err,r.err);
r=await as(A,`select * from audit_logs`); ok('student cannot read the audit log',r.rows&&r.rows.length===0);
r=await as(A,`update profiles set deadline_reminders_enabled=false where id=$1`,[A]); ok('student can turn deadline reminders off',!r.err&&r.n===1,r.err);
r=await as(B,`update profiles set deadline_reminders_enabled=false where id=$1`,[A]); ok('student cannot change a teammate reminder setting',r.n===0||!!r.err);
r=await as(adv,`select * from audit_logs`); ok('adviser reads the audit log (including the automatic member_joined rows)',r.rows&&r.rows.length>=2&&r.rows.some(x=>x.action==='evaluation_submitted')&&r.rows.some(x=>x.action==='member_joined'));
r=await as(adv,`update audit_logs set action='hacked'`); ok('audit log cannot be edited',!!r.err||r.n===0);
r=await as(adv,`delete from audit_logs`); ok('audit log cannot be deleted',!!r.err||r.n===0);
r=await as(A,`insert into audit_logs(actor_id,actor_name,actor_role,adviser_id,team_id,action) values ($1,'Ana','student',$2,'CAP-BRAVO','fake')`,[A,adv]); ok('student cannot write an audit entry for another team',!!r.err);
// delete team cascade
r=await as(adv,`delete from teams where code='CAP-BRAVO'`); ok('adviser deletes a team',!r.err&&r.n===1,JSON.stringify(r));
r=await su(`select team_id from profiles where id=$1`,[D]); ok('members of a deleted team are unassigned',r.rows[0].team_id===null);
r=await as(A,`delete from teams where code='CAP-ALPHA'`); ok('student cannot delete a team',r.n===0||!!r.err);
console.log(`\n${pass} passed, ${fail} failed`);
})().catch(e=>{console.error('ERR',e);process.exit(1)});

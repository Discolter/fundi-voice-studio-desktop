import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {actorDirectoryData} from '../package/web/actor-directory.js';
import {renderActorDirectory} from '../package/web/actor-directory-view.js';
import {escapeHTML} from '../package/web/core.js';

const actor=(id,name,castGroup='',voiceGroup='')=>({id,name,castGroup,voiceGroup,telegram:id,notes:'',demos:[]});
const role=(id,actorId,status,lineCount)=>({id,actorId,status,lineCount,character:id});
const project=(id,title,roles,extra={})=>({id,title,episodes:[{id:id+'-ep',roles}],...extra});
const state={actors:[actor('anna','Анна','main','female'),actor('boris','Борис','support','male'),actor('empty','Без ролей'),{...actor('retired','Удалённый'),retiredAt:'2026-01-01'}],projects:[
  project('one','Проект один',[role('pending','anna','waiting',null),role('review','anna','received',30),role('large','boris','recording',350)]),
  project('two','Проект два',[role('accepted','anna','done',100)]),
  project('archive','Архив',[role('old','anna','waiting',200)],{archived:true}),
  project('hidden','Скрытый',[role('secret','anna','waiting',999)],{hidden:true})
]};
const cloud={connected:true,vacations:[{actorId:'anna',status:'planned'}]};
const ui={actorCast:'all',actorGender:'all',actorStatus:'all',actorLoad:'all',actorProject:'all',actorSort:'name',actorFavorites:['boris'],workloadIncludeArchive:false,workloadQuery:'',query:'',actorSelected:'anna',actorPanel:'overview'};
const get=overrides=>actorDirectoryData(state,cloud,{...ui,...overrides});
const snapshot=JSON.stringify(state);
let data=get();
assert.equal(data.all.length,3,'Retired actors excluded; unassigned actors retained');
let anna=data.all.find(r=>r.actor.id==='anna');
assert.equal(anna.pending,1);assert.equal(anna.inReview,1);assert.equal(anna.accepted,1);
assert.equal(anna.pendingUnknown,1);assert.equal(anna.pendingLines,0);
assert.equal(anna.debts,1);
assert.equal(data.all.find(r=>r.actor.id==='boris').debts,0,'A role actively recording is not a debt');
assert.equal(data.maxLoadScore,7);
assert.equal(get({workloadQuery:'@anna'}).maxLoadScore,7,'Directory filters keep a comparable meter scale');
assert.equal(get({actorProject:'two'}).maxLoadScore,1,'Zero workload has a valid scale');
assert.equal(anna.statistics.averageDays,null,'No synthetic delivery dates');
assert.equal(anna.status.key,'planned');
assert.equal(data.all.find(r=>r.actor.id==='boris').tier,'high');
assert.deepEqual(get({actorCast:'favorites'}).rows.map(r=>r.actor.id),['boris']);
assert.deepEqual(get({actorCast:'main'}).rows.map(r=>r.actor.id),['anna']);
assert.deepEqual(get({actorCast:'support',actorGender:'female'}).rows,[],'Filters intersect');
assert.deepEqual(get({actorGender:'unspecified'}).rows.map(r=>r.actor.id),['empty']);
assert.deepEqual(get({actorLoad:'high'}).rows.map(r=>r.actor.id),['boris']);
assert.deepEqual(get({actorStatus:'idle'}).rows.map(r=>r.actor.id),['empty']);
assert.deepEqual(get({actorStatus:'planned'}).rows.map(r=>r.actor.id),['anna']);
assert.deepEqual(get({workloadQuery:'@BOR'}).rows.map(r=>r.actor.id),['boris']);
data=get({actorProject:'two'});assert.equal(data.rows.length,1);
assert.equal(data.rows[0].pending,0);assert.equal(data.rows[0].accepted,1);
assert.equal(data.rows[0].statistics.assigned,1,'Project scopes delivery stats too');
assert.equal(get({workloadIncludeArchive:true}).all.find(r=>r.actor.id==='anna').pending,2);
assert.equal(get({workloadIncludeArchive:true}).projects.some(p=>p.id==='hidden'),false);
assert.equal(get({actorProject:'missing'}).rows.length,3,'Stale project filter safely resets scope');
assert.equal(get({actorSort:'load-desc'}).rows[0].actor.id,'boris');
assert.equal(JSON.stringify(state),snapshot,'Filters and analytics never mutate source data');

const source=readFileSync(new URL('../package/web/app.js',import.meta.url),'utf8');
assert.doesNotMatch(source,/\['workload','workload','Нагрузка'\]/,'No standalone navigation item');
assert.match(source,/route\.page==='workload'\?'actors'/,'Old history routes resolve to Actors');
assert.match(source,/actorFavorites:ui\.actorFavorites/,'Favorites persist in UI preferences');
assert.match(source,/withRoleReviews\(state,cloud\.reviews\|\|\[\]\)/);
assert.match(source,/if\(event\.target\.id==='workload-search'\)/);
assert.match(source,/next\.setSelectionRange\(start,end\)/,'Search keeps typing position');
const helpers={e:escapeHTML,icon:name=>`<svg>${name}</svg>`,options:(pairs,value)=>pairs.map(([key,label])=>`<option value="${escapeHTML(key)}" ${key===value?'selected':''}>${escapeHTML(label)}</option>`).join(''),heading:title=>`<h1>${title}</h1>`,actorAvatar:()=>'<span>AVATAR</span>',episodeLabel:()=> 'Серия 1',roleStageName:s=>s};
const render=overrides=>renderActorDirectory(get(overrides),cloud,{...ui,...overrides},helpers);
const html=render();
for(const label of ['Актёры','Основной состав','Вспомогательный состав','Состав не указан','Избранные','На запись','Долги','На проверке','Всего ролей','Реплик на запись','Учитывать архивные проекты'])assert.ok(html.includes(label),label);
for(const action of ['actor-select','actor-favorite','actor-recordings','actor-details','edit-actor','actor-cast-tab','actor-panel-tab'])assert.ok(html.includes('data-action="'+action+'"'),action);
assert.match(html,/0 \+ \?/,'Unknown line counts are visible');
assert.match(html,/<meter class="ad-load-bar" min="0" max="7" value="1"[^>]*14%/);
assert.match(html,/<meter class="ad-load-bar" min="0" max="7" value="0"[^>]*0%/);
assert.match(html,/<meter class="ad-load-bar" min="0" max="7" value="7"[^>]*100%/);
assert.match(html,/data-actor-drop="cast"/,'Cast drag/drop remains available');
const groups=[...html.matchAll(/<tbody class="ad-voice-group" data-actor-drop="cast" data-drop-cast="([^"]*)" data-voice-group="([^"]+)">([\s\S]*?)<\/tbody>/g)];
assert.deepEqual(groups.map(([,cast,voice,markup])=>[cast,voice,...Array.from(markup.matchAll(/data-actor-row="([^"]+)"/g),m=>m[1])]),[
  ['main','female','anna'],['support','male','boris'],['','unspecified','empty']
],'Each actor belongs to the right voice group within their cast');
assert.match(render({actorGender:'male'}),/<th colspan="6" scope="rowgroup">[^\n]*Мужские голоса/);
assert.doesNotMatch(render({actorGender:'male'}),/Женские голоса|Голос не указан<small>/,'Filtered voice groups are hidden when empty');
assert.match(render({actorPanel:'projects'}),/data-qv-role="pending"/,'Project role opens existing quick view');
assert.match(render({actorPanel:'statistics'}),/Нет|Прочерк/);
assert.match(render({actorPanel:'notes'}),/data-action="actor-notes"/);
assert.match(render({workloadQuery:'no matches',actorSelected:''}),/Актёры не найдены/);
state.actors[0].name='<img src=x onerror=alert(1)>';state.actors[0].notes='<script>bad</script>';
assert.doesNotMatch(render({actorPanel:'notes'}),/<script>|<img src=x/,'Actor text is escaped');

// Existing role-specific, notification-bundle and actor-wide recording views coexist.
const begin=source.indexOf('function recordingForRole('),end=source.indexOf('function recordingRole(',begin);
const recordingForRole=new Function(source.slice(begin,end)+';return recordingForRole;')();
const filterBody=source.slice(source.indexOf('function renderStudioFiles(){'),source.indexOf("  showModal(context?",source.indexOf('function renderStudioFiles(){')));
const filter=new Function('cloud','recordingContext','modal','recordingForRole',filterBody.replace('function renderStudioFiles(){','')+';return items;');
const files=[{actorId:'anna',roleId:'pending',fileId:'f1'},{actorId:'anna',roleId:'accepted',fileId:'f2',roles:[{roleId:'accepted'},{roleId:'review'}]},{actorId:'boris',roleId:'large',fileId:'f3'}];
const visible=context=>filter({files},context,{querySelector:()=>null},recordingForRole).map(f=>f.fileId);
assert.deepEqual(visible({actorId:'anna'}),['f1','f2']);
assert.deepEqual(visible({actorId:'anna',roleId:'review'}),['f2']);
assert.deepEqual(visible({actorId:'anna',fileIds:['f1']}),['f1']);
assert.deepEqual(visible(null),['f1','f2','f3']);
console.log('PASS unified actors: filters, real metrics, unknown values, scope, archived/retired data, safe rendering, navigation and recording isolation');

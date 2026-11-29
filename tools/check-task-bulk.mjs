import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {seedState,newProject} from '../package/web/core.js';
import {bulkTaskKey,retainVisibleTasks,deleteBulkTasks} from '../package/web/task-bulk.js';
import {buildTaskSnapshot,mergeTaskSnapshots} from '../package/web/task-cloud-sync.js';

const state=seedState(),first=newProject({title:'Первый'}),second=newProject({title:'Второй'});
const ep1=first.episodes[0],ep2=second.episodes[0];
ep1.tasks=[{id:'t1',title:'Монтаж',priority:'high'},{id:'t2',title:'Звук',priority:'low',done:true},{id:'t3',title:'Сведение',priority:'normal'}];
ep2.tasks=[{id:'t1',title:'Повторяющийся ID в другом проекте',priority:'normal'},{id:'t4',title:'Загрузка',priority:'urgent'}];
ep1.roles=[{id:'r1',character:'Главный',status:'waiting'}];
state.projects=[first,second];
const baseline=buildTaskSnapshot(state);
const key=(p,ep,t)=>bulkTaskKey(p.id,ep.id,t);
const selected=new Set([key(first,ep1,'t1'),key(first,ep1,'t3'),key(second,ep2,'t4')]);
retainVisibleTasks(selected,[{p:first,ep:ep1,t:ep1.tasks[0]},{p:first,ep:ep1,t:ep1.tasks[2]},{p:second,ep:ep2,t:ep2.tasks[1]}]);
assert.equal(selected.size,3);
const hidden=new Set(selected);
retainVisibleTasks(hidden,[{p:first,ep:ep1,t:ep1.tasks[0]}]);
assert.equal(hidden.size,1,'Filter must drop hidden selections before deletion');
assert.equal(hidden.has(key(first,ep1,'t1')),true);
const result=deleteBulkTasks(state,selected);
assert.equal(result.removed,3);
assert.deepEqual(result.touchedProjects,[first.id,second.id]);
assert.deepEqual(ep1.tasks.map(x=>x.id),['t2']);
assert.deepEqual(ep2.tasks.map(x=>x.id),['t1'],'A same-named task in another project is untouched');
assert.equal(ep1.roles[0].id,'r1','Role data is never altered');
assert.equal(ep1.tasks[0].done,true,'Completed tasks remain unchanged when not selected');
const merged=mergeTaskSnapshots(buildTaskSnapshot(state),baseline,baseline);
assert.deepEqual(merged.conflicts,[]);
assert.deepEqual(merged.tasks.map(x=>x.title).sort(),['Звук','Повторяющийся ID в другом проекте'].sort(),
  'Batch deletion syncs to Cloud without resurrecting removed assignments');
assert.equal(deleteBulkTasks(state,selected).removed,0,'Repeated operation cannot delete additional tasks');
const app=readFileSync(new URL('../package/web/app.js',import.meta.url),'utf8');
const css=readFileSync(new URL('../package/web/task-priorities.css',import.meta.url),'utf8');
const host=readFileSync(new URL('../package/LocalServer.cs',import.meta.url),'utf8');
for(const term of ['task-bulk-checkbox','bulk-task-select-all','delete-selected-tasks','clear-task-selection',
  'retainVisibleTasks(selectedTasks,tasks)','deleteBulkTasks(state,keys)',"case 'delete-selected-tasks'"])
  assert.ok(app.includes(term),'Bulk task UI missing '+term);
for(const view of ['function episodeTasks(', 'function renderMyTasks(']){
  const source=app.slice(app.indexOf(view),app.indexOf('\nfunction ',app.indexOf(view)+1));
  assert.ok(source.includes('taskBulkBar(tasks,'),'Both task views must render the shared bulk toolbar');
}

const makeCheckbox=(id,inert=false)=>{
  const row={classList:{toggle(_class,selected){row.selected=selected;}}};
  return {dataset:{id:'project',ep:'episode',item:id},checked:false,
    closest(selector){return selector==='tr'?row:inert?{}:null;}};
};
const boxes=[makeCheckbox('first'),makeCheckbox('group-first',true),makeCheckbox('group-second',true),
  makeCheckbox('middle'),makeCheckbox('last')];
const group={...makeCheckbox('group'),dataset:{taskSelectionGroup:'group-panel'}};
const count={},selectAll={},clear={},label={};
const remove={querySelector:()=>label};
const controls={
  '#bulk-task-select-all':selectAll,'.my-task-bulk-count strong':count,
  '[data-action="clear-task-selection"]':clear,'[data-action="delete-selected-tasks"]':remove
};
const selection=runInNewContext(
  app.slice(app.indexOf('function clearTaskSelection('),app.indexOf('function taskBulkBar('))+
  '\n({clearTaskSelection,selectTaskRow,setTaskSelection,taskGroupCheckboxes,updateTaskSelection})',
  {selectedTasks:new Set(),taskSelectionAnchor:'',bulkTaskKey,
    app:{querySelector:()=>({querySelector:selector=>controls[selector]}),
      querySelectorAll:selector=>selector==='.task-bulk-checkbox'?boxes:[group]},
    document:{getElementById:()=>({querySelectorAll:()=>boxes.slice(1,3)})}}
);
selection.updateTaskSelection();
assert.equal(remove.disabled,true);
selection.selectTaskRow(boxes[0],true,false);
selection.selectTaskRow(boxes[4],true,true);
assert.deepEqual(boxes.map(box=>box.checked),[true,false,false,true,true],'Range goes through expanded rows only');
assert.equal(selectAll.indeterminate,true);
assert.equal(count.textContent,'3');
selection.setTaskSelection([boxes[1]],true);
assert.equal(group.indeterminate,true);
selection.setTaskSelection(selection.taskGroupCheckboxes(group),true);
assert.equal(group.checked,true);
assert.equal(selectAll.checked,true);
assert.equal(remove.disabled,false);
selection.clearTaskSelection();
selection.updateTaskSelection();
assert.ok(boxes.every(box=>!box.checked));
assert.equal(remove.disabled,true);
assert.ok(css.includes('.my-task-bulk-bar'));
assert.ok(css.includes('.task-bulk-selected'));
assert.ok(host.includes('"/task-bulk.js"'),'Desktop server must serve imported JS module');
console.log('PASS: batch selection in both task views, collapsed groups, visible ranges, history and Cloud propagation');

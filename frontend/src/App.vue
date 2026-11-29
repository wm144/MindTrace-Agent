<script setup lang="ts">
import { computed, ref } from 'vue'
import WorkspaceShell from './shell/WorkspaceShell.vue'
import {
  analyse,
  buildEvidenceBundle,
  clearEvidence,
  loadEvidence,
  prompt,
  reviewEvidence,
  saveEvidence,
  type EvidenceRecord,
  type ReviewStatus,
  type StudentId,
} from './adapters/learning'
import { ruleCatalog } from './adapters/rules'

const role = ref<'student' | 'teacher'>('student')
const student = ref<StudentId>('A')
const answer = ref('')
const latest = ref<EvidenceRecord | null>(null)
const records = ref<EvidenceRecord[]>([])
const error = ref('')
const notice = ref('')
const notes = ref<Record<string, string>>({})

function refresh(): void {
  const loaded = loadEvidence()
  records.value = loaded.records
  notice.value = loaded.warning
}
refresh()

const selected = computed(() => records.value.filter((item) => item.student === student.value))
const pendingCount = computed(() => records.value.filter((item) => item.review.status === 'pending').length)
const reviewing = computed(() => records.value.filter((item) => item.review.status !== 'pending').length)

function submit(): void {
  try {
    const record = analyse(student.value, answer.value)
    const saved = saveEvidence(record)
    refresh()
    latest.value = record
    error.value = ''
    if (!saved.ok) notice.value = saved.warning
  } catch (event) {
    error.value = (event as Error).message
    latest.value = null
  }
}

function select(next: StudentId): void {
  student.value = next
  answer.value = ''
  latest.value = null
  error.value = ''
}

function decide(record: EvidenceRecord, status: ReviewStatus): void {
  records.value = reviewEvidence(record.id, status, notes.value[record.id] ?? '')
  if (latest.value && latest.value.id === record.id) {
    latest.value = records.value.find((item) => item.id === record.id) ?? latest.value
  }
}

function reset(): void {
  clearEvidence()
  refresh()
  latest.value = null
  notes.value = {}
  error.value = ''
}

function exportBundle(): void {
  const bundle = buildEvidenceBundle(records.value)
  const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `mindtrace-evidence-${new Date().toISOString().slice(0, 10)}.json`
  link.click()
  URL.revokeObjectURL(url)
}

function when(iso: string): string {
  return new Date(iso).toLocaleString('zh-CN')
}

function statusText(status: string): string {
  return status === 'approved' ? '已通过' : status === 'needs_revision' ? '需修改' : '待复核'
}

function statusLabel(status: string): string {
  return status === 'ok' ? '成功' : status === 'empty' ? '未命中' : '失败'
}
</script>

<template>
  <WorkspaceShell
    project="MindTrace-Agent"
    eyebrow="LEARNING AGENT LAB"
    subtitle="让每一次学习反馈都有可追溯的依据"
    mode="规则基线 v2 · 本地会话"
    :steps="['阅读任务', '提交解释', '查看诊断依据', '教师复核证据']"
  >
    <div class="stage-intro">
      <div>
        <span class="section-label">EVIDENCE-BASED LEARNING / DEMO</span>
        <h2>过拟合诊断实验室</h2>
        <p class="muted">规则模式，无外部大模型；诊断只给线索，不自动评级。数据仅保存在本机浏览器。</p>
      </div>
      <span class="pill">LOCAL SESSION · v2</span>
    </div>

    <div class="role-switch">
      <button @click="role = 'student'" :aria-pressed="role === 'student'">学生工作区</button>
      <button @click="role = 'teacher'" :aria-pressed="role === 'teacher'">
        教师证据视图<span v-if="pendingCount" class="dot">{{ pendingCount }}</span>
      </button>
    </div>

    <p v-if="notice" class="banner warn">本地存储提示：{{ notice }}</p>

    <template v-if="role === 'student'">
      <div class="student-select">
        <span>演示身份</span>
        <button @click="select('A')" :aria-pressed="student === 'A'">学生 A</button>
        <button @click="select('B')" :aria-pressed="student === 'B'">学生 B</button>
        <small>DEMO / SAMPLE 身份，不含真实学生信息</small>
      </div>

      <section class="problem-card">
        <span class="section-label">CASE 001 · IMAGE CLASSIFICATION</span>
        <h2>猫狗分类模型发生了什么？</h2>
        <p>{{ prompt }}</p>
        <div class="metrics">
          <div><small>TRAIN ACCURACY</small><strong>99%</strong></div>
          <div><small>VALIDATION ACCURACY</small><strong>78%</strong></div>
          <div><small>GAP</small><strong>21 pt</strong></div>
        </div>
      </section>

      <div class="learning-grid">
        <section class="panel">
          <span class="section-label">YOUR EXPLANATION</span>
          <h3>写下你的判断</h3>
          <textarea
            v-model="answer"
            rows="7"
            :aria-label="`学生 ${student} 的回答`"
            placeholder="例如：这可能是过拟合，因为训练集表现远高于验证集。我会加正则化，并用同一验证集比较干预前后的准确率。"
          ></textarea>
          <div class="row">
            <button class="action" @click="submit">提交并获得规则反馈</button>
            <span class="counter" :class="{ over: answer.length > 1200 }">{{ answer.length }} / 1200</span>
          </div>
          <p v-if="error" class="banner error" role="alert">{{ error }}</p>
        </section>

        <section class="panel feedback">
          <span class="section-label">TRACEABLE FEEDBACK</span>
          <h3>{{ latest ? `给学生 ${latest.student} 的建议` : '等待回答' }}</h3>
          <p v-if="latest">{{ latest.feedback }}</p>
          <p v-else class="muted">提交回答后，这里显示规则命中、知识出处与下一步可检验的动作。</p>

          <template v-if="latest">
            <div class="chips" aria-label="规则命中">
              <span class="chip" v-for="ruleId in latest.diagnosisBasis.ruleIds" :key="ruleId">{{ ruleId }}</span>
              <span v-if="!latest.diagnosisBasis.ruleIds.length" class="chip muted-chip">规则未命中</span>
            </div>
            <div v-if="latest.diagnosisBasis.matched.length" class="matched">
              命中片段：<code v-for="word in latest.diagnosisBasis.matched" :key="word">{{ word }}</code>
            </div>
            <div class="next-step"><b>下一步：</b>{{ latest.nextStep }}</div>
            <p v-if="latest.knowledgeMiss" class="banner warn">本地知识库未命中，本条反馈不含文献引用，需教师复核后再使用。</p>
            <div class="citations">
              <h4>引用依据（{{ latest.citations.length }}）</h4>
              <article v-for="item in latest.citations" :key="item.id">
                <strong>{{ item.id }}</strong>
                <p>{{ item.claim }}</p>
                <small>
                  {{ item.citation.authors }}（{{ item.citation.year }}）《{{ item.citation.title }}》· {{ item.citation.publisher }}
                  <span class="tag">{{ item.verification === 'secondary_source' ? '二手来源已核对' : '未核验' }}</span>
                </small>
              </article>
            </div>
            <details class="trace">
              <summary>工具调用日志（{{ latest.toolTrace.length }} 步 · trace {{ latest.toolTrace[0]?.traceId ?? '—' }}）</summary>
              <table>
                <thead><tr><th>#</th><th>工具</th><th>状态</th><th>耗时</th><th>输出摘要</th></tr></thead>
                <tbody>
                  <tr v-for="step in latest.toolTrace" :key="step.step">
                    <td>{{ step.step }}</td>
                    <td><code>{{ step.tool }}</code></td>
                    <td><span class="tag" :class="step.status">{{ statusLabel(step.status) }}</span></td>
                    <td>{{ step.durationMs }} ms</td>
                    <td class="summary">{{ step.outputSummary }}</td>
                  </tr>
                </tbody>
              </table>
            </details>
            <div class="trace">
              <small>规则版本 {{ latest.diagnosisBasis.rulesetVersion }} · 来源 {{ latest.source }} · {{ latest.mode }}</small>
            </div>
          </template>
        </section>
      </div>

      <section class="panel recent">
        <span class="section-label">LEARNING EVIDENCE</span>
        <h3>学生 {{ student }} 的当前会话记录（{{ selected.length }}）</h3>
        <p v-if="!selected.length" class="muted">暂无记录；提交后将保存在本机浏览器。</p>
        <article v-for="record in selected.slice(0, 3)" :key="record.id">
          <time>{{ when(record.createdAt) }}</time>
          <p>{{ record.answer }}</p>
          <small>{{ record.diagnosis }} · <span class="tag" :class="record.review.status">{{ statusText(record.review.status) }}</span></small>
        </article>
      </section>
    </template>

    <template v-else>
      <div class="teacher-head">
        <div>
          <span class="section-label">TEACHER REVIEW / CURRENT BROWSER</span>
          <h2>学习证据记录</h2>
          <p class="muted">共 {{ records.length }} 条，待复核 {{ pendingCount }} 条，已处理 {{ reviewing }} 条。仅显示本机浏览器数据。</p>
        </div>
        <div class="row">
          <button class="secondary" @click="exportBundle">导出证据包 JSON</button>
          <button class="secondary" @click="reset">清空本地演示记录</button>
        </div>
      </div>

      <p v-if="!records.length" class="banner warn">暂无记录，请先以学生身份提交一条回答。</p>

      <section v-for="record in records" :key="record.id" class="panel evidence-item">
        <header class="evidence-head">
          <div>
            <span class="section-label">DEMO STUDENT {{ record.student }}</span>
            <h3>{{ when(record.createdAt) }}</h3>
          </div>
          <span class="tag" :class="record.review.status">{{ statusText(record.review.status) }}</span>
        </header>
        <p><b>回答：</b>{{ record.answer }}</p>
        <p><b>规则反馈：</b>{{ record.feedback }}</p>
        <div class="chips">
          <span class="chip" v-for="ruleId in record.diagnosisBasis.ruleIds" :key="ruleId">{{ ruleId }}</span>
          <span v-if="!record.diagnosisBasis.ruleIds.length" class="chip muted-chip">规则未命中</span>
        </div>
        <details class="trace">
          <summary>诊断依据与工具日志（{{ record.toolTrace.length }} 步）</summary>
          <p v-if="record.diagnosisBasis.matched.length">命中片段：{{ record.diagnosisBasis.matched.join('、') }}</p>
          <p>规则版本：{{ record.diagnosisBasis.rulesetVersion }} · 知识引用：{{ record.citations.map((item) => item.id).join('、') || '无' }}</p>
          <table>
            <thead><tr><th>#</th><th>工具</th><th>状态</th><th>耗时</th><th>输出摘要</th></tr></thead>
            <tbody>
              <tr v-for="step in record.toolTrace" :key="step.step">
                <td>{{ step.step }}</td>
                <td><code>{{ step.tool }}</code></td>
                <td><span class="tag" :class="step.status">{{ statusLabel(step.status) }}</span></td>
                <td>{{ step.durationMs }} ms</td>
                <td class="summary">{{ step.outputSummary }}</td>
              </tr>
            </tbody>
          </table>
        </details>
        <div class="review-box">
          <input v-model="notes[record.id]" :aria-label="`复核备注 ${record.id}`" placeholder="复核备注，例如：请补充验证集的划分方式" />
          <button class="action" @click="decide(record, 'approved')">通过</button>
          <button class="secondary" @click="decide(record, 'needs_revision')">需修改</button>
        </div>
        <p v-if="record.review.reviewedAt" class="muted review-note">
          复核人 {{ record.review.reviewer }} · {{ when(record.review.reviewedAt) }}
          <template v-if="record.review.note"> · 备注：{{ record.review.note }}</template>
        </p>
      </section>

      <details class="panel trace rules">
        <summary>规则依据说明（{{ ruleCatalog().length }} 条规则）</summary>
        <article v-for="rule in ruleCatalog()" :key="rule.id">
          <code>{{ rule.id }}</code> <b>{{ rule.label }}</b>
          <p>{{ rule.rationale }}</p>
          <small>匹配式：{{ rule.patterns.join(' / ') }}</small>
        </article>
      </details>
    </template>

    <template #drawer="{ active }">
      <p>{{ ['先读题面给出的两个数字，再判断问题性质。', '写清判断依据，避免只说“模型不好”。', '每条反馈都能展开规则ID、命中片段、知识出处与工具日志。', '教师逐条通过或退回，备注随记录保存，可导出证据包。'][active] }}</p>
      <p class="muted">数据：localStorage · 可随时清除 · 无网络请求</p>
    </template>
  </WorkspaceShell>
</template>

<style scoped>
.stage-intro,
.teacher-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 15px;
  margin-bottom: 18px;
}
.stage-intro h2,
.teacher-head h2 {
  margin: 6px 0;
  font-size: 25px;
}
.stage-intro p,
.teacher-head p {
  margin: 0;
}
.role-switch {
  display: flex;
  gap: 7px;
  border-bottom: 1px solid #315a42;
  padding-bottom: 12px;
  margin-bottom: 15px;
}
.role-switch button,
.student-select button {
  background: #173a2a;
  color: #c3e1cc;
  border: 1px solid #3b684b;
  border-radius: 9px;
  padding: 9px 13px;
  position: relative;
}
.role-switch button[aria-pressed='true'],
.student-select button[aria-pressed='true'] {
  background: #4ba676;
  color: #092018;
  border-color: #9fe6b2;
}
.dot {
  display: inline-grid;
  place-items: center;
  min-width: 18px;
  height: 18px;
  margin-left: 7px;
  border-radius: 9px;
  background: #ffcfac;
  color: #4a2606;
  font-size: 11px;
  font-weight: 700;
}
.student-select {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 14px;
  flex-wrap: wrap;
}
.student-select span {
  color: #afd5ba;
}
.student-select small {
  color: #8fbaa1;
}
.problem-card {
  padding: 25px;
  border: 1px solid #5b8566;
  border-radius: 16px;
  background: linear-gradient(105deg, #153c29, #10281f);
  margin-bottom: 15px;
}
.problem-card h2 {
  font-size: 25px;
  margin: 8px 0;
}
.problem-card p {
  font-size: 16px;
  color: #d5eedb;
}
.metrics {
  display: flex;
  gap: 9px;
  flex-wrap: wrap;
  margin-top: 22px;
}
.metrics div {
  display: grid;
  gap: 4px;
  min-width: 120px;
  border: 1px solid #4d805d;
  border-radius: 10px;
  padding: 12px 16px;
  background: #0a2119;
}
.metrics small {
  font-size: 10px;
  color: #8cb89d;
}
.metrics strong {
  font-size: 26px;
  color: #b9f6c4;
}
.learning-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}
.learning-grid textarea {
  width: 100%;
  resize: vertical;
  background: #091c15;
  color: #eef8ef;
  border: 1px solid #4b795c;
  border-radius: 9px;
  padding: 12px;
  margin: 0 0 12px;
}
.feedback p {
  line-height: 1.7;
}
.banner {
  border-radius: 9px;
  padding: 9px 12px;
  font-size: 13px;
  margin: 10px 0 0;
}
.banner.error {
  border: 1px solid #c98d63;
  background: #3a2114;
  color: #ffd9bd;
}
.banner.warn {
  border: 1px solid #c7a86a;
  background: #322a15;
  color: #ffe6ae;
}
.chips {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin: 12px 0;
}
.chip {
  border: 1px solid #5c9574;
  background: #173a2a;
  border-radius: 20px;
  padding: 4px 10px;
  font-size: 12px;
  color: #c9f0d4;
}
.muted-chip {
  border-color: #6c7f70;
  color: #a9bcae;
}
.matched {
  font-size: 12px;
  color: #9dc9ae;
  margin-bottom: 10px;
}
.matched code {
  background: #143224;
  border-radius: 5px;
  padding: 2px 6px;
  margin-right: 5px;
  color: #d8f3de;
}
.next-step {
  border-left: 3px solid #79c79b;
  padding-left: 10px;
  margin: 12px 0;
  color: #d2ecdb;
  font-size: 13px;
}
.citations h4 {
  margin: 16px 0 8px;
  font-size: 13px;
  color: #a9d6b8;
}
.citations article {
  border-top: 1px solid #315a42;
  padding: 10px 0;
}
.citations strong {
  color: #b9f6c4;
  font-size: 12px;
}
.citations p {
  margin: 4px 0;
  font-size: 13px;
  color: #d3e9d8;
}
.citations small {
  color: #8fb69d;
  font-size: 11px;
  line-height: 1.6;
}
.tag {
  display: inline-block;
  border: 1px solid #4f8669;
  border-radius: 12px;
  padding: 2px 8px;
  font-size: 11px;
  color: #c2ebcb;
  margin-left: 4px;
}
.tag.pending {
  border-color: #c7a86a;
  color: #ffe6ae;
}
.tag.approved,
.tag.ok {
  border-color: #78c79c;
  color: #b9f6c4;
}
.tag.needs_revision,
.tag.error {
  border-color: #c98d63;
  color: #ffd9bd;
}
.tag.empty {
  border-color: #8d9f92;
  color: #cfdcd2;
}
.trace {
  border-top: 1px solid #3a6047;
  margin-top: 16px;
  padding-top: 10px;
  color: #b2e4bd;
  font-size: 12px;
}
.trace summary {
  cursor: pointer;
  color: #a9d6b8;
}
.trace table {
  width: 100%;
  border-collapse: collapse;
  margin-top: 8px;
  font-size: 11px;
}
.trace td:nth-child(3),
.trace td:nth-child(4) {
  white-space: nowrap;
}
.trace th,
.trace td {
  text-align: left;
  border-bottom: 1px solid #315a42;
  padding: 6px 6px;
  vertical-align: top;
}
.trace th {
  color: #8fbaa1;
  font-weight: 400;
}
.trace code {
  color: #d8f3de;
}
.summary {
  max-width: 240px;
  overflow-wrap: anywhere;
  color: #a7cbb3;
}
.recent {
  margin-top: 14px;
}
.recent article {
  border-top: 1px solid #315a42;
  padding: 10px 0;
}
.recent article p {
  margin: 5px 0;
  color: #cce4d2;
}
.counter {
  font-size: 12px;
  color: #8fbaa1;
}
.counter.over {
  color: #ffcfac;
}
.evidence-item {
  margin-bottom: 14px;
}
.evidence-head {
  display: flex;
  justify-content: space-between;
  align-items: start;
  gap: 10px;
}
.evidence-head h3 {
  margin: 4px 0 10px;
  font-size: 14px;
  color: #a9d6b8;
}
.review-box {
  display: flex;
  gap: 8px;
  margin-top: 14px;
  flex-wrap: wrap;
}
.review-box input {
  flex: 1;
  min-width: 220px;
  background: #091c15;
  border: 1px solid #4b795c;
  border-radius: 9px;
  color: #eef8ef;
  padding: 9px 11px;
}
.review-note {
  font-size: 12px;
  margin: 8px 0 0;
}
.rules article {
  border-top: 1px solid #315a42;
  padding: 8px 0;
}
.rules p {
  margin: 4px 0;
  color: #cce4d2;
}
@media (max-width: 700px) {
  .stage-intro,
  .teacher-head {
    flex-direction: column;
    align-items: start;
  }
  .learning-grid {
    grid-template-columns: 1fr;
  }
  .problem-card {
    padding: 16px;
  }
}
</style>

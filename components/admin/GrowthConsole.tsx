'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { GrowthDashboard, GrowthLead, GrowthLeadStatus, OutreachStatus } from '@/lib/growth-engine';
import styles from './GrowthConsole.module.css';

type Props = { initial: GrowthDashboard; ar: boolean };

type ScoutLead = {
  id: string; side: string; name: string; handle?: string; platform: string;
  status: string; mawthooq_status?: string; qualification_score?: number;
  domain?: string; canonical_id?: string; website?: string;
  indicative_budget?: number; indicative_rate?: number;
  do_not_contact?: boolean; opted_in?: boolean;
  commercial_registration?: string; representative_name?: string;
  categories?: string[]; followers?: number; avg_views?: number; engagement_rate?: number;
  rate_min?: number; rate_max?: number; budget_min?: number; budget_max?: number;
  profile_url?: string; availability?: string;
};

type EligibilityCheck = {
  id: string; campaignId: string; checkType: string; status: string;
  blocking: boolean; evidenceSummary?: string; targetAccount?: string;
  expiresAt?: string; invalidationReason?: string;
};

type ScoutWorkspace = {
  sponsors: ScoutLead[]; creators: ScoutLead[];
  outreach: unknown[]; counts: { sponsors: number; creators: number; outreach: number };
};

type Tab = 'dashboard' | 'sponsor-scout' | 'creator-scout' | 'campaign-hold';

const money = (value: number) => new Intl.NumberFormat('en-SA', { maximumFractionDigits: 0 }).format(value || 0);
const compact = (value: number) => new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(value || 0);

export default function GrowthConsole({ initial, ar }: Props) {
  const [data, setData] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [side, setSide] = useState<'creator' | 'brand'>('creator');
  const [tab, setTab] = useState<Tab>('dashboard');

  const [scoutData, setScoutData] = useState<ScoutWorkspace | null>(null);
  const [holdData, setHoldData] = useState<{ campaignId: string; releasable: boolean; blocking: EligibilityCheck[] } | null>(null);
  const [holdCampaignId, setHoldCampaignId] = useState('');
  const [scoutBusy, setScoutBusy] = useState(false);
  const [scoutError, setScoutError] = useState('');

  const t = (a: string, e: string) => (ar ? a : e);
  const creators = data.leads.filter((x) => x.side === 'creator');
  const brands = data.leads.filter((x) => x.side === 'brand');
  const qualified = data.leads.filter((x) => ['qualified', 'invited', 'joined'].includes(x.status)).length;
  const joined = data.leads.filter((x) => x.status === 'joined').length;
  const approvedOutreach = data.outreach.filter((x) => ['approved', 'sent', 'replied', 'joined'].includes(x.status)).length;

  const connectorRows = useMemo(() => [
    ['TikTok Discovery', data.connectors.tiktokDiscovery],
    ['TikTok Messaging', data.connectors.tiktokMessaging],
    ['AI Copy', data.connectors.aiCopy],
    ['Mawthooq', data.connectors.mawthooq],
    ['Auto Send', data.connectors.autoSend],
  ], [data.connectors]);

  const fetchScout = useCallback(async () => {
    setScoutBusy(true); setScoutError('');
    try {
      const res = await fetch('/api/admin/scouting');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load scouting data');
      setScoutData(json.data);
    } catch (e) {
      setScoutError(e instanceof Error ? e.message : 'Failed to load scouting data');
    } finally { setScoutBusy(false); }
  }, []);

  useEffect(() => {
    if ((tab === 'sponsor-scout' || tab === 'creator-scout') && !scoutData) {
      fetchScout();
    }
  }, [tab, scoutData, fetchScout]);

  async function checkHold() {
    if (!holdCampaignId.trim()) return;
    setScoutBusy(true); setScoutError('');
    try {
      const res = await fetch(`/api/admin/scouting?view=release&campaignId=${holdCampaignId}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to check release');
      setHoldData({ campaignId: holdCampaignId, ...json.data });
    } catch (e) {
      setScoutError(e instanceof Error ? e.message : 'Failed to check release');
    } finally { setScoutBusy(false); }
  }

  async function scoutAction(payload: Record<string, unknown>, key: string) {
    setScoutBusy(true); setScoutError('');
    try {
      const res = await fetch('/api/admin/scouting', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Request failed');
      await fetchScout();
    } catch (e) {
      setScoutError(e instanceof Error ? e.message : 'Request failed');
    } finally { setScoutBusy(false); }
  }

  async function mutate(payload: Record<string, unknown>, key: string) {
    setBusy(key); setError('');
    try {
      const response = await fetch('/api/admin/growth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || 'Request failed');
      setData(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Request failed');
    } finally { setBusy(null); }
  }

  async function createLead(form: HTMLFormElement) {
    const fd = new FormData(form);
    const list = (name: string) => String(fd.get(name) || '').split(',').map((x) => x.trim()).filter(Boolean);
    const number = (name: string) => Number(fd.get(name) || 0);
    const payload = {
      action: 'createLead', side,
      name: String(fd.get('name') || ''), handle: String(fd.get('handle') || '') || undefined,
      platform: String(fd.get('platform') || 'tiktok'), profileUrl: String(fd.get('profileUrl') || '') || undefined,
      source: 'manual', city: String(fd.get('city') || '') || undefined,
      categories: list('categories'), audience: list('audience'), followers: number('followers'), avgViews: number('avgViews'), engagementRate: number('engagementRate'),
      rateMin: side === 'creator' ? number('min') : 0, rateMax: side === 'creator' ? number('max') : 0,
      budgetMin: side === 'brand' ? number('min') : 0, budgetMax: side === 'brand' ? number('max') : 0,
      mawthooqStatus: side === 'brand' ? 'not_required' : 'unknown', notes: String(fd.get('notes') || '') || undefined,
    };
    await mutate(payload, 'create');
    form.reset();
  }

  function verifyLead(lead: GrowthLead) {
    const reference = window.prompt(t('أدخل مرجع/رقم تحقق موثوق أو رابط التحقق', 'Enter Mawthooq verification reference or verification URL'), lead.mawthooqReference || '');
    if (!reference) return;
    mutate({ action: 'updateLead', id: lead.id, mawthooqStatus: 'verified', mawthooqReference: reference }, `verify:${lead.id}`);
  }

  function setLeadStatus(id: string, status: GrowthLeadStatus) {
    mutate({ action: 'updateLead', id, status }, `lead:${id}:${status}`);
  }

  function outreach(id: string, status: OutreachStatus) {
    mutate({ action: 'updateOutreach', id, status }, `out:${id}:${status}`);
  }

  const tabItems: { key: Tab; labelAr: string; labelEn: string }[] = [
    { key: 'dashboard', labelAr: 'لوحة القيادة', labelEn: 'Dashboard' },
    { key: 'sponsor-scout', labelAr: 'استكشاف الرعاة', labelEn: 'Sponsor Scout' },
    { key: 'creator-scout', labelAr: 'استكشاف المبدعين', labelEn: 'Creator Scout' },
    { key: 'campaign-hold', labelAr: 'بوابة التفعيل', labelEn: 'Campaign Hold' },
  ];

  return <div className={styles.shell} dir={ar ? 'rtl' : 'ltr'}>
    <section className={styles.hero}>
      <div>
        <span className={styles.eyebrow}>SponsorLoop Growth Engine</span>
        <h1>{t('مركز اكتساب الرعاة وصناع المحتوى', 'Sponsor & creator acquisition control center')}</h1>
        <p>{t('اكتشاف، تأهيل، تواصل، مطابقة وامتثال في مسار واحد. الإرسال الخارجي يبقى بموافقة بشرية حتى يتم ربط TikTok Business APIs رسميًا.', 'Discover, qualify, outreach, match and verify in one workflow. External sending stays human-approved until official TikTok Business APIs are connected.')}</p>
      </div>
      <div className={styles.heroBadge}><b>{data.connectors.tiktokDiscovery === 'connected' ? t('TikTok متصل','TikTok connected') : t('TikTok API بانتظار الربط','TikTok API gated')}</b><small>{t('لا يوجد scraping أو إرسال عشوائي','No scraping or blind outreach')}</small></div>
    </section>

    <nav className={styles.tabBar}>
      {tabItems.map(ti => (
        <button key={ti.key} className={tab === ti.key ? styles.tabActive : styles.tab} onClick={() => setTab(ti.key)}>
          {ar ? ti.labelAr : ti.labelEn}
        </button>
      ))}
    </nav>

    {(error || scoutError) && <div className={styles.error}>{error || scoutError}</div>}

    {tab === 'dashboard' && <>
      <section className={styles.kpis}>
        <Kpi label={t('مبدعون','Creators')} value={creators.length} />
        <Kpi label={t('رعاة محتملون','Brand leads')} value={brands.length} />
        <Kpi label={t('مؤهلون','Qualified')} value={qualified} />
        <Kpi label={t('انضموا','Joined')} value={joined} />
        <Kpi label={t('رسائل جاهزة/مرسلة','Outreach active')} value={approvedOutreach} />
        <Kpi label={t('أفضل تطابق','Top match')} value={data.matches[0] ? `${data.matches[0].score}%` : '—'} />
      </section>

      <section className={styles.agentGrid}>
        {data.agents.map((agent) => <article key={agent.id} className={styles.agentCard}><div className={styles.agentTop}><strong>{agent.name}</strong><span data-state={agent.status}>{agent.status}</span></div><p>{agent.purpose}</p></article>)}
      </section>

      <section className={styles.twoCol}>
        <article className={styles.panel}>
          <div className={styles.panelHead}><div><span className={styles.eyebrow}>{t('الموصلات','Connectors')}</span><h2>{t('جاهزية القنوات','Channel readiness')}</h2></div></div>
          <div className={styles.connectorList}>{connectorRows.map(([name, state]) => <div key={name}><span>{name}</span><b data-state={state}>{state}</b></div>)}</div>
        </article>
        <article className={styles.panel}>
          <div className={styles.panelHead}><div><span className={styles.eyebrow}>Funnel</span><h2>{t('قمع النمو','Growth funnel')}</h2></div></div>
          <div className={styles.funnel}>{Object.entries(data.funnel).map(([key, value]) => <div key={key}><b>{value}</b><span>{key}</span></div>)}</div>
        </article>
      </section>

      <section className={styles.panel}>
        <div className={styles.panelHead}><div><span className={styles.eyebrow}>{t('إدخال مرشح','Lead intake')}</span><h2>{t('أضف مبدعًا أو راعيًا محتملاً','Add a creator or sponsor lead')}</h2></div><div className={styles.segment}><button className={side === 'creator' ? styles.active : ''} onClick={() => setSide('creator')}>{t('مبدع','Creator')}</button><button className={side === 'brand' ? styles.active : ''} onClick={() => setSide('brand')}>{t('راعي','Brand')}</button></div></div>
        <form className={styles.form} onSubmit={(e) => { e.preventDefault(); createLead(e.currentTarget); }}>
          <input name="name" required placeholder={t('الاسم','Name')} />
          <input name="handle" placeholder="@handle" />
          <select name="platform" defaultValue="tiktok"><option value="tiktok">TikTok</option><option value="instagram">Instagram</option><option value="youtube">YouTube</option><option value="linkedin">LinkedIn</option><option value="other">Other</option></select>
          <input name="profileUrl" type="url" placeholder="https://..." />
          <input name="city" placeholder={t('المدينة','City')} />
          <input name="categories" placeholder={t('القطاعات: gaming, food','Categories: gaming, food')} />
          <input name="audience" placeholder={t('الجمهور: 18-34, Riyadh','Audience: 18-34, Riyadh')} />
          <input name="followers" type="number" min="0" placeholder={t('المتابعون','Followers')} />
          <input name="avgViews" type="number" min="0" placeholder={t('متوسط المشاهدات','Avg views')} />
          <input name="engagementRate" type="number" min="0" max="100" step="0.1" placeholder={t('التفاعل %','Engagement %')} />
          <input name="min" type="number" min="0" placeholder={side === 'creator' ? t('أقل سعر','Minimum rate') : t('أقل ميزانية','Minimum budget')} />
          <input name="max" type="number" min="0" placeholder={side === 'creator' ? t('أعلى سعر','Maximum rate') : t('أعلى ميزانية','Maximum budget')} />
          <input name="notes" placeholder={t('ملاحظات','Notes')} />
          <button disabled={busy === 'create'}>{busy === 'create' ? t('جاري الحفظ...','Saving...') : t('إضافة وتأهيل','Add & qualify')}</button>
        </form>
      </section>

      <section className={styles.panel}>
        <div className={styles.panelHead}><div><span className={styles.eyebrow}>Scout Queue</span><h2>{t('المرشحون المكتشفون','Discovered leads')}</h2></div><small>{t('الدرجة تجمع النشاط، التفاعل، الملاءمة التجارية والامتثال','Score combines activity, engagement, commercial fit and compliance')}</small></div>
        <div className={styles.tableWrap}><table><thead><tr><th>{t('الحساب','Lead')}</th><th>{t('نوع','Side')}</th><th>{t('مؤشرات','Signals')}</th><th>{t('سعر/ميزانية','Rate / budget')}</th><th>{t('موثوق','Mawthooq')}</th><th>{t('درجة','Score')}</th><th>{t('حالة','Status')}</th><th>{t('إجراء','Action')}</th></tr></thead><tbody>{data.leads.map((lead) => <tr key={lead.id}><td><strong>{lead.name}</strong><small>{lead.handle || lead.profileUrl || lead.platform}</small></td><td>{lead.side}</td><td><span>{compact(lead.followers)} followers</span><small>{compact(lead.avgViews)} views · {lead.engagementRate}% ER</small></td><td>{lead.side === 'creator' ? `${money(lead.rateMin)}–${money(lead.rateMax)} SAR` : `${money(lead.budgetMin)}–${money(lead.budgetMax)} SAR`}</td><td><span className={styles.status} data-state={lead.mawthooqStatus}>{lead.mawthooqStatus}</span></td><td><b className={styles.score}>{lead.qualificationScore}</b></td><td><span className={styles.status} data-state={lead.status}>{lead.status}</span></td><td><div className={styles.actions}>{lead.side === 'creator' && lead.mawthooqStatus !== 'verified' && <button onClick={() => verifyLead(lead)} disabled={Boolean(busy)}>{t('تحقق موثوق','Verify')}</button>}<button onClick={() => mutate({ action: 'draftOutreach', leadId: lead.id, channel: lead.platform === 'linkedin' ? 'linkedin' : lead.platform === 'tiktok' ? 'tiktok' : 'manual' }, `draft:${lead.id}`)} disabled={Boolean(busy)}>{t('صياغة تواصل','Draft')}</button>{lead.status === 'discovered' && <button onClick={() => setLeadStatus(lead.id, 'qualified')}>{t('تأهيل','Qualify')}</button>}</div></td></tr>)}</tbody></table></div>
      </section>

      <section className={styles.twoCol}>
        <article className={styles.panel}>
          <div className={styles.panelHead}><div><span className={styles.eyebrow}>Outreach Copilot</span><h2>{t('طابور التواصل','Outreach queue')}</h2></div><small>{t('لا يتم الإرسال آليًا من هذه النسخة','No automatic sending in this release')}</small></div>
          <div className={styles.stack}>{data.outreach.length === 0 && <Empty text={t('أنشئ مسودة من أحد المرشحين','Draft outreach from any lead')} />}{data.outreach.map((item) => <div key={item.id} className={styles.outreach}><div><strong>{item.leadName}</strong><span className={styles.status} data-state={item.status}>{item.status}</span></div><p>{ar ? item.messageAr : item.messageEn}</p><small>{item.channel}</small><div className={styles.actions}>{item.status === 'draft' && <button onClick={() => outreach(item.id, 'approved')}>{t('اعتماد','Approve')}</button>}{item.status === 'approved' && <button onClick={() => outreach(item.id, 'sent')}>{t('تأكيد تم الإرسال','Mark sent')}</button>}{item.status === 'sent' && <button onClick={() => outreach(item.id, 'replied')}>{t('ردّ','Replied')}</button>}{['approved','sent','replied'].includes(item.status) && <button onClick={() => outreach(item.id, 'joined')}>{t('انضم للمنصة','Joined')}</button>}</div></div>)}</div>
        </article>

        <article className={styles.panel}>
          <div className={styles.panelHead}><div><span className={styles.eyebrow}>Matchmaker</span><h2>{t('أفضل التطابقات','Best matches')}</h2></div><small>{t('الميزانية + القطاع + الجمهور + الموقع + الامتثال','Budget + category + audience + geography + compliance')}</small></div>
          <div className={styles.stack}>{data.matches.slice(0, 12).map((match) => <div key={match.id} className={styles.match}><div className={styles.matchTop}><strong>{match.brandName} ↔ {match.creatorName}</strong><b>{match.score}%</b></div><div className={styles.budget}>{t('الميزانية المقترحة','Suggested budget')}: <strong>{money(match.suggestedBudget)} SAR</strong></div><ul>{(ar ? match.reasonsAr : match.reasonsEn).map((r) => <li key={r}>{r}</li>)}</ul></div>)}</div>
        </article>
      </section>
    </>}

    {tab === 'sponsor-scout' && <ScoutQueue
      ar={ar} t={t} side="brand"
      leads={scoutData?.sponsors ?? []}
      loading={scoutBusy}
      onAction={scoutAction}
      disabled={scoutBusy}
    />}

    {tab === 'creator-scout' && <ScoutQueue
      ar={ar} t={t} side="creator"
      leads={scoutData?.creators ?? []}
      loading={scoutBusy}
      onAction={scoutAction}
      disabled={scoutBusy}
    />}

    {tab === 'campaign-hold' && <section className={styles.panel}>
      <div className={styles.panelHead}>
        <div>
          <span className={styles.eyebrow}>{t('بوابة التفعيل','Eligibility Gate')}</span>
          <h2>{t('لماذا الحملة معلقة؟','Why is this campaign on hold?')}</h2>
        </div>
      </div>
      <div className={styles.holdSearch}>
        <input
          placeholder={t('أدخل معرف الحملة','Enter campaign ID')}
          value={holdCampaignId}
          onChange={e => setHoldCampaignId(e.target.value)}
        />
        <button onClick={checkHold} disabled={scoutBusy || !holdCampaignId.trim()}>
          {scoutBusy ? t('جاري الفحص...','Checking...') : t('فحص الأهلية','Check eligibility')}
        </button>
      </div>
      {holdData && <div className={styles.holdResult}>
        <div className={styles.holdStatus} data-releasable={holdData.releasable}>
          <strong>{holdData.releasable
            ? t('الحملة جاهزة للتفعيل','Campaign is releasable')
            : t('الحملة معلقة — فحوصات غير مكتملة','Campaign on hold — unresolved checks')
          }</strong>
          <span className={styles.status} data-state={holdData.releasable ? 'qualified' : 'failed'}>
            {holdData.releasable ? t('جاهز','Ready') : t('محجوز','Held')}
          </span>
        </div>
        {holdData.blocking.length > 0 && <div className={styles.holdBlocking}>
          <h3>{t('الفحوصات المعلقة','Blocking checks')}</h3>
          <div className={styles.stack}>
            {holdData.blocking.map(check => (
              <div key={check.id} className={styles.holdCheck}>
                <div className={styles.holdCheckTop}>
                  <strong>{check.checkType.replace(/_/g, ' ')}</strong>
                  <span className={styles.status} data-state={check.status}>{check.status}</span>
                </div>
                {check.evidenceSummary && <p>{check.evidenceSummary}</p>}
                {check.targetAccount && <small>{t('الحساب المستهدف','Target')}: {check.targetAccount}</small>}
                {check.expiresAt && <small>{t('تنتهي','Expires')}: {new Date(check.expiresAt).toLocaleDateString()}</small>}
                {check.invalidationReason && <small className={styles.holdWarn}>{t('سبب الإبطال','Invalidated')}: {check.invalidationReason}</small>}
              </div>
            ))}
          </div>
        </div>}
      </div>}
      {holdData === null && !scoutBusy && <Empty text={t('أدخل معرف الحملة أعلاه لفحص حالة بوابة التفعيل','Enter a campaign ID above to check the eligibility gate status')} />}
    </section>}

    <section className={styles.policy}>
      <strong>{t('قاعدة التشغيل','Operating rule')}</strong>
      <p>{t('الـAgents يكتشفون ويصنفون ويكتبون ويقترحون. أي دعوة خارجية تبقى بموافقة بشرية، وأي Creator يدخل حملة في السعودية يمر عبر بوابة التحقق من متطلبات موثوق والإفصاح الإعلاني قبل التفعيل.', 'Agents discover, qualify, draft and recommend. External outreach stays human-approved, and Saudi creator activations pass a Mawthooq/electronic-ad compliance gate before activation.')}</p>
    </section>
  </div>;
}

function ScoutQueue({ ar, t, side, leads, loading, onAction, disabled }: {
  ar: boolean; t: (a: string, e: string) => string; side: 'brand' | 'creator';
  leads: ScoutLead[]; loading: boolean;
  onAction: (payload: Record<string, unknown>, key: string) => Promise<void>;
  disabled: boolean;
}) {
  const isBrand = side === 'brand';
  return <section className={styles.panel}>
    <div className={styles.panelHead}>
      <div>
        <span className={styles.eyebrow}>{isBrand ? t('استكشاف الرعاة','Sponsor Scout') : t('استكشاف المبدعين','Creator Scout')}</span>
        <h2>{isBrand
          ? t('الرعاة المكتشفون','Discovered sponsors')
          : t('المبدعون المكتشفون','Discovered creators')
        }</h2>
      </div>
      <small>{t('الحالة + التحقق + DNC','Status + verification + DNC')}</small>
    </div>
    {loading && leads.length === 0 && <Empty text={t('جاري التحميل...','Loading...')} />}
    {!loading && leads.length === 0 && <Empty text={isBrand
      ? t('لا يوجد رعاة مكتشفون حتى الآن','No sponsor leads yet')
      : t('لا يوجد مبدعون مكتشفون حتى الآن','No creator leads yet')
    } />}
    {leads.length > 0 && <div className={styles.tableWrap}><table>
      <thead><tr>
        <th>{t('الاسم','Name')}</th>
        <th>{isBrand ? t('النطاق','Domain') : t('القناة','Channel')}</th>
        <th>{t('الحالة','Status')}</th>
        <th>{isBrand ? t('الميزانية','Budget') : t('السعر','Rate')}</th>
        <th>{t('موثوق','Mawthooq')}</th>
        <th>DNC</th>
        {isBrand && <th>{t('سجل تجاري','CR')}</th>}
        <th>{t('إجراء','Action')}</th>
      </tr></thead>
      <tbody>{leads.map(lead => <tr key={lead.id}>
        <td><strong>{lead.name}</strong><small>{lead.handle || lead.platform}</small></td>
        <td><small>{isBrand ? (lead.domain || lead.website || '—') : (lead.canonical_id || lead.profile_url || '—')}</small></td>
        <td><span className={styles.status} data-state={lead.status}>{lead.status}</span></td>
        <td>{isBrand
          ? (lead.indicative_budget ? `${money(lead.indicative_budget)} SAR` : (lead.budget_min ? `${money(lead.budget_min)}–${money(lead.budget_max ?? 0)} SAR` : '—'))
          : (lead.indicative_rate ? `${money(lead.indicative_rate)} SAR` : (lead.rate_min ? `${money(lead.rate_min)}–${money(lead.rate_max ?? 0)} SAR` : '—'))
        }</td>
        <td><span className={styles.status} data-state={lead.mawthooq_status || 'unknown'}>{lead.mawthooq_status || 'unknown'}</span></td>
        <td>{lead.do_not_contact ? <span className={styles.status} data-state="failed">DNC</span> : <span className={styles.status} data-state="qualified">{t('مسموح','OK')}</span>}</td>
        {isBrand && <td><small>{lead.commercial_registration || '—'}</small></td>}
        <td><div className={styles.actions}>
          {lead.status === 'discovered' && <button disabled={disabled} onClick={() => onAction({ action: 'updateScoutLead', id: lead.id, status: 'ready_for_review' }, `review:${lead.id}`)}>{t('مراجعة','Review')}</button>}
          {lead.status === 'ready_for_review' && <button disabled={disabled} onClick={() => onAction({ action: 'updateScoutLead', id: lead.id, status: 'approved' }, `approve:${lead.id}`)}>{t('اعتماد','Approve')}</button>}
          {!lead.do_not_contact && lead.status !== 'do_not_contact' && <button disabled={disabled} onClick={() => onAction({ action: 'updateScoutLead', id: lead.id, doNotContact: true, doNotContactReason: 'Manual DNC' }, `dnc:${lead.id}`)}>{t('DNC','DNC')}</button>}
          {!lead.do_not_contact && <button disabled={disabled} onClick={() => onAction({ action: 'draftOutreach', leadId: lead.id, channel: 'manual' }, `draft:${lead.id}`)}>{t('صياغة تواصل','Draft')}</button>}
        </div></td>
      </tr>)}</tbody>
    </table></div>}
  </section>;
}

function Kpi({ label, value }: { label: string; value: number | string }) { return <div className={styles.kpi}><small>{label}</small><strong>{value}</strong></div>; }
function Empty({ text }: { text: string }) { return <div className={styles.empty}>{text}</div>; }

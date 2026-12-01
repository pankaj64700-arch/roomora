import Button from './components/ui/Button';
import React, { useState } from 'react';
import { Save, Wallet } from 'lucide-react';
import { supabase } from './lib/supabase';

export default function SubscriptionManager({ plans, onUpdated }) {
  const [drafts, setDrafts] = useState({});
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState(null);

  function change(id, field, value) {
    setDrafts(current => ({ ...current, [id]: { ...current[id], [field]: value } }));
  }

  async function save(plan) {
    const submitted = drafts[plan.id];
    setBusy(plan.id);
    setNotice(null);
    try {
      const { error } = await supabase.rpc('admin_update_subscription_plan', {
        p_plan_id: plan.id,
        p_name: plan.name,
        p_monthly_price: Number(plan.monthly_price),
        p_token_allowance: Number(plan.token_allowance),
        p_active: plan.active
      });
      if (error) throw error;
      await onUpdated?.();
      setDrafts(current => {
        if (current[plan.id] !== submitted) return current;
        const next = { ...current };
        delete next[plan.id];
        return next;
      });
      setNotice({ text: 'Plan saved.' });
    } catch (error) {
      setNotice({ text: error.message || 'Unable to save this plan.', error: true });
    } finally {
      setBusy('');
    }
  }

  return <div className="subscription-manager">
    {notice && <p className="auth-message" role={notice.error ? 'alert' : 'status'}>{notice.text}</p>}
    {plans.map(plan => {
      const row = { ...plan, ...drafts[plan.id] };
      return <article className="subscription-card" key={row.id}>
        <div className="subscription-card-head">
          <div><Wallet size={18}/><h3>{row.name}</h3></div>
          <label><input type="checkbox" checked={row.active} onChange={e => change(row.id, 'active', e.target.checked)}/> Active</label>
        </div>
        <div className="role-grid">
          <label className="form-label">Monthly price (₹)<input type="number" min="0" value={row.monthly_price} onChange={e => change(row.id, 'monthly_price', e.target.value)}/></label>
          <label className="form-label">Tokens / month<input type="number" min="0" value={row.token_allowance} onChange={e => change(row.id, 'token_allowance', e.target.value)}/></label>
        </div>
        <Button variant="primary" className="dash-primary" disabled={Boolean(busy)} onClick={() => save(row)}>
          <Save size={15}/>{busy === row.id ? 'Saving…' : 'Save plan'}
        </Button>
      </article>;
    })}
  </div>;
}

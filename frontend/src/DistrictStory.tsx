import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Pause, Play } from 'lucide-react';
import {
  CmoOverviewResponse,
  RoleCode,
  ROLE_PROFILES,
  SectionId,
} from './types/domain';
import './district.css';

export function StaffAccess({
  role,
  change,
}: {
  role: RoleCode | null;
  change: (code: RoleCode | null) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function session(action: string, fields: object) {
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch('/api/session/' + action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fields),
      });
      const data = await response.json();
      if (!response.ok) throw Error(data.detail || 'Please try again.');
      change(data.role);
      dialog.current?.close();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Connection unavailable');
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button
        className="staff-entry"
        disabled={busy}
        onClick={() =>
          role ? void session('logout', {}) : dialog.current?.showModal()
        }
      >
        {role ? role + ' · Sign out' : 'Staff sign in'}
      </button>
      <dialog
        ref={dialog}
        className="staff-dialog"
        onClose={() => {
          dialog.current?.querySelector('form')?.reset();
          setMessage('');
        }}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void session(
              'login',
              Object.fromEntries(new FormData(e.currentTarget)),
            );
          }}
        >
          <h2>District staff sign in</h2>
          <p>Visitors can explore the synthetic register without signing in.</p>
          <label>
            Staff role
            <select name="role" autoComplete="username">
              {Object.values(ROLE_PROFILES).map((r) => (
                <option key={r.userId} value={r.userId}>
                  {r.roleTitle}
                </option>
              ))}
            </select>
          </label>
          <label>
            Password
            <input
              type="password"
              autoComplete="current-password"
              name="password"
              required
            />
          </label>
          <div role="alert">{message}</div>
          <button type="button" onClick={() => dialog.current?.close()}>
            Cancel
          </button>
          <button type="submit" disabled={busy}>
            Sign in
          </button>
        </form>
      </dialog>
    </>
  );
}

function Diorama({ held }: { held: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [paused, pause] = useState(
    () => matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const stopped = useRef(paused);
  stopped.current = paused || held;
  const [fallback, setFallback] = useState(false);
  useEffect(() => {
    let closed = false,
      stop: (() => void) | undefined;
    import('./RouteModel')
      .then(({ mountRoute }) => {
        if (!closed && canvas.current)
          stop = mountRoute(canvas.current, () => stopped.current);
      })
      .catch(() => {
        if (!closed) setFallback(true);
      });
    return () => {
      closed = true;
      stop?.();
    };
  }, []);
  return (
    <div className="model">
      {fallback ? (
        <img
          src="/district.jpg"
          alt="Illustration of a medicine transfer between two clinics"
        />
      ) : (
        <>
          <canvas
            ref={canvas}
            aria-label="Illustration of a medicine van travelling between facilities"
          />
          <button
            disabled={held}
            title={held ? 'Transfer on hold' : 'Toggle motion'}
            onClick={() => pause(!paused)}
            aria-label={paused ? 'Play animation' : 'Pause animation'}
          >
            {paused ? <Play size={15} /> : <Pause size={15} />}
          </button>
        </>
      )}
      <small>
        {held
          ? 'On hold · No dispatch'
          : '3D illustration · Synthetic district'}
      </small>
    </div>
  );
}

export function DistrictStory({
  data, choice, select,
  district,
  open,
}: {
  choice:string; select:(code:string)=>void;
  data: CmoOverviewResponse | null;
  district: string;
  open: (id: SectionId) => void;
}) {

  const routes = (data?.transfers ?? []).filter(
    (r) => !['REJECTED', 'CANCELLED'].includes(r.status),
  );
  const route =
    routes.find((r) => r.transfer_code === choice) ??
    routes.find(
      (r) => r.status === 'PENDING' && r.donor_code.startsWith('CHC'),
    ) ??
    routes.find((r) => r.status === 'PENDING') ??
    routes[0];
  const alert =
    data?.shortage_alerts.find(
      (a) =>
        a.edl_code === route?.edl_code &&
        a.facility_code === route?.recipient_code,
    ) ?? (!route ? data?.shortage_alerts[0] : undefined);
  const held = route?.status === 'HELD';
  return (
    <section className="story">
      <div className="brief">
        <div className="eyeline">
          {district} district &nbsp; / &nbsp; Synthetic trial
        </div>
        <h2>
          {route?.medicine_name ??
            alert?.medicine_name ??
            'District supply review'}
        </h2>
        {route ? (
          <>
            <div className="lane">
              {route.donor_code}
              <ArrowRight size={19} />
              {route.recipient_code}
              <strong>{route.status.replace(/_/g, ' ')}</strong>
            </div>
            <p>
              {held ? (
                route.hold_reason
              ) : (
                <>
                  {alert && alert.coverage_days != null && (
                    <>
                      {route.recipient_code} has{' '}
                      <b>{alert.coverage_days.toFixed(1)} days</b> of
                      cover.{' '}
                    </>
                  )}
                  {route.status === 'PENDING'
                    ? 'Proposed transfer'
                    : 'Approved transfer'}{' '}
                  of <b>{route.approved_units || route.offered_units} units</b>{' '}
                  over {route.distance_km.toFixed(1)} km. Estimated travel time{' '}
                  {route.eta_minutes} min.
                  {['DISPATCHED', 'PARTIAL_RECEIVED', 'RECEIVED'].includes(
                    route.status,
                  ) && (
                    <>
                      {' '}
                      Received {route.received_units}. Outstanding{' '}
                      {route.approved_units - route.received_units}.
                    </>
                  )}
                </>
              )}
            </p>
          </>
        ) : (
          <p>
            {alert
              ? alert.facility_code +
                ' has ' +
                alert.usable_units +
                ' units. Review shortages in the CMO desk.'
              : 'Open the district register to inspect batches and stock coverage.'}
          </p>
        )}
        <div className="story-actions">
          {routes.length > 0 && (
            <select
              aria-label="Inspect transfer"
              value={route?.transfer_code}
              onChange={(e) => select(e.target.value)}
            >
              {routes.map((r) => (
                <option key={r.id} value={r.transfer_code}>
                  {r.donor_code} → {r.recipient_code} · {r.edl_code} ·{' '}
                  {r.status}
                </option>
              ))}
            </select>
          )}
          <button onClick={() => {select(route?.transfer_code??'');open('transport');window.scrollTo(0,0)}}>
            Explore route <ArrowRight size={16} />
          </button>
        </div>
      </div>
      <Diorama held={!!held} />
    </section>
  );
}

import React, { useState } from 'react';
import {
  CheckCircle2,
  FileText,
  Printer,
  Snowflake,
  Truck,
  X,
} from 'lucide-react';
import {
  CircleMarker,
  MapContainer,
  Polyline,
  Popup,
  TileLayer,
  Tooltip,
} from 'react-leaflet';
import { LocaleCode, t } from '../i18n/locales';
import {
  GeoFacility,
  RoleProfile,
  TransferRouteItem,
} from '../types/domain';

interface TransportSectionProps {
  facilities: GeoFacility[];
  transfers: TransferRouteItem[];
  role: RoleProfile;
  activeFacilityCode: string;
  locale: LocaleCode;
  onDispatch: (order: TransferRouteItem) => void;
  onReceive: (order: TransferRouteItem, units: number) => void;
}

function markerColor(status: string): string {
  if (status === 'NORMAL') return '#15803D';
  if (status === 'LOW') return '#D97706';
  return '#DC2626';
}

function routeColor(status: string): string {
  if (status === 'DISPATCHED') return '#0284C7';
  if (status === 'APPROVED') return '#0F766E';
  if (status === 'RECEIVED' || status === 'PARTIAL_RECEIVED') return '#15803D';
  return '#7C3AED';
}

export const TransportSection: React.FC<TransportSectionProps> = ({
  facilities,
  transfers,
  role,
  activeFacilityCode,
  locale,
  onDispatch,
  onReceive,
}) => {
  const [challanRoute, setChallanRoute] = useState<TransferRouteItem | null>(null);

  const center: [number, number] =
    facilities.length > 0
      ? [facilities[0].lat, facilities[0].lng]
      : [16.2076, 77.3463];

  const activeRoutes = transfers.filter((o) =>
    ['PENDING', 'APPROVED', 'DISPATCHED', 'RECEIVED', 'PARTIAL_RECEIVED'].includes(o.status),
  );

  return (
    <div className="space-y-5">
      {/* Real Interactive Leaflet Map */}
      <section className="rounded border border-slate-300 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
          <div>
            <h2 className="text-sm font-bold text-[#0F2942]">
              {t(locale, 'mapTitle')}
            </h2>
            <p className="text-xs text-slate-600">{t(locale, 'mapHint')}</p>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-semibold">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-[#15803D]" /> &gt;14d
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-[#D97706]" /> 5–14d
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-[#DC2626]" /> &lt;5d
            </span>
          </div>
        </div>

        <div className="h-[420px] w-full">
          <MapContainer
            key={`${center[0]}-${center[1]}`}
            center={center}
            zoom={9}
            scrollWheelZoom={true}
            className="z-0 h-full w-full"
          >
            <TileLayer
              attribution="&copy; OpenStreetMap contributors"
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {activeRoutes.map((route) => {
              const coords =
                route.route_coordinates && route.route_coordinates.length >= 2
                  ? route.route_coordinates
                  : [
                      [route.donor_lat, route.donor_lng] as [number, number],
                      [route.recipient_lat, route.recipient_lng] as [number, number],
                    ];
              return (
                <Polyline
                  key={route.id}
                  positions={coords}
                  pathOptions={{
                    color: routeColor(route.status),
                    weight: route.status === 'DISPATCHED' ? 5 : 3.5,
                    opacity: 0.85,
                    dashArray: route.status === 'PENDING' ? '6 6' : undefined,
                  }}
                >
                  <Tooltip sticky>
                    <div className="text-xs">
                      <div className="font-bold">
                        {route.transfer_code}: {route.donor_code} → {route.recipient_code}
                      </div>
                      <div>
                        {route.distance_km} km · ETA {route.eta_minutes} min ·{' '}
                        {route.transport_mode}
                      </div>
                    </div>
                  </Tooltip>
                  <Popup>
                    <div className="space-y-1 text-xs">
                      <div className="font-bold text-[#0F2942]">
                        {route.transfer_code} ({route.status})
                      </div>
                      <div>
                        {route.donor_name} → {route.recipient_name}
                      </div>
                      <div>
                        {route.medicine_name} ({route.approved_units || route.offered_units} units)
                      </div>
                      <div>
                        {route.distance_km} km · ETA {route.eta_minutes} min
                      </div>
                    </div>
                  </Popup>
                </Polyline>
              );
            })}

            {facilities.map((fac) => (
              <CircleMarker
                key={fac.id}
                center={[fac.lat, fac.lng]}
                radius={fac.facility_type === 'DDW' ? 11 : fac.facility_type === 'DH' ? 10 : 7}
                pathOptions={{
                  color: '#FFFFFF',
                  weight: 2,
                  fillColor: markerColor(fac.coverage_status),
                  fillOpacity: 0.92,
                }}
              >
                <Tooltip direction="top">
                  {fac.code} ({fac.facility_type}) · {fac.coverage_days}d
                </Tooltip>
                <Popup>
                  <div className="space-y-1 text-xs">
                    <div className="font-bold text-[#0F2942]">
                      {fac.code} — {fac.name}
                    </div>
                    <div>
                      Tier: {fac.facility_type} · Cold-Chain:{' '}
                      {fac.cold_chain_capable ? '2–8°C Ready' : 'Ambient Only'}
                    </div>
                    <div>
                      Usable: {fac.total_usable_units} · Coverage: {fac.coverage_days}d
                    </div>
                  </div>
                </Popup>
              </CircleMarker>
            ))}
          </MapContainer>
        </div>
      </section>

      {/* Cold-Chain / Ambient Transport & Dispatch -> In-Transit -> Receive Table */}
      <section className="rounded border border-slate-300 bg-white">
        <div className="border-b border-slate-200 bg-[#0F2942] px-4 py-3 text-white">
          <h3 className="text-sm font-bold">
            Dispatch → In-Transit → Physical Receipt ({activeRoutes.length} routes)
          </h3>
          <p className="text-xs text-slate-300">
            Verify cold-chain/ambient vehicle assignment before dispatch and confirm received units at the destination facility.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-[#F4F6F9] text-left text-[11px] font-bold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Route Code</th>
                <th className="px-4 py-2.5">Origin → Destination</th>
                <th className="px-4 py-2.5">Transport &amp; Cold-Chain</th>
                <th className="px-4 py-2.5 text-right">Distance &amp; ETA</th>
                <th className="px-4 py-2.5 text-right">Approved / Received</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Transport Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activeRoutes.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2 font-mono font-bold text-[#0F2942]">
                    {r.transfer_code}
                  </td>
                  <td className="px-4 py-2">
                    <div className="font-semibold">
                      {r.donor_code} → {r.recipient_code}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {r.edl_code} · {r.medicine_name} ({r.batch_no})
                    </div>
                  </td>
                  <td className="px-4 py-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${
                        r.transport_mode === 'COLD_CHAIN_VAN'
                          ? 'border-sky-300 bg-sky-50 text-sky-800'
                          : 'border-slate-300 bg-slate-50 text-slate-700'
                      }`}
                    >
                      {r.transport_mode === 'COLD_CHAIN_VAN' && (
                        <Snowflake className="h-3 w-3" />
                      )}
                      {r.transport_mode}
                    </span>
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      {r.challan_no ? `Challan: ${r.challan_no} · ` : ''}
                      {r.carrier_name || 'Awaiting carrier assignment'}
                    </div>
                  </td>
                  <td className="px-4 py-2 text-right font-mono">
                    {r.distance_km} km · {r.eta_minutes}m
                  </td>
                  <td className="px-4 py-2 text-right font-mono font-bold">
                    {r.approved_units || r.offered_units} / {r.received_units}
                    {r.discrepancy_units > 0 && (
                      <span className="ml-1 text-rose-700">
                        (-{r.discrepancy_units})
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2 font-mono font-bold">
                    {r.status === 'DISPATCHED' ? 'IN-TRANSIT' : r.status}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <div className="inline-flex flex-wrap items-center justify-end gap-1">
                      {r.status === 'APPROVED' && (
                        <button
                          type="button"
                          disabled={
                            !role.canDispatch ||
                            (activeFacilityCode !== 'ALL' &&
                              activeFacilityCode !== r.donor_code)
                          }
                          onClick={() => onDispatch(r)}
                          className="inline-flex items-center gap-1 rounded border border-sky-700 bg-sky-700 px-2.5 py-1 font-semibold text-white hover:bg-sky-800 disabled:opacity-40"
                        >
                          <Truck className="h-3 w-3" />
                          <span>{t(locale, 'btnDispatch')}</span>
                        </button>
                      )}

                      {['DISPATCHED','PARTIAL_RECEIVED'].includes(r.status) && (
                        <>
                          <button
                            type="button"
                            disabled={
                              !role.canReceive ||
                              (activeFacilityCode !== 'ALL' &&
                                activeFacilityCode !== r.recipient_code)
                            }
                            onClick={() => onReceive(r, r.approved_units - r.received_units)}
                            className="inline-flex items-center gap-1 rounded border border-emerald-700 bg-emerald-700 px-2.5 py-1 font-semibold text-white hover:bg-emerald-800 disabled:opacity-40"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            <span>{t(locale, 'btnReceiveFull')} ({r.approved_units - r.received_units})</span>
                          </button>
                          {r.approved_units - r.received_units > 5 && (
                            <button
                              type="button"
                              disabled={
                                !role.canReceive ||
                                (activeFacilityCode !== 'ALL' &&
                                  activeFacilityCode !== r.recipient_code)
                              }
                              onClick={() => onReceive(r, r.approved_units - r.received_units - 5)}
                              className="rounded border border-amber-400 bg-amber-50 px-2 py-1 font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-40"
                            >
                              Partial (-5)
                            </button>
                          )}
                        </>
                      )}

                      {r.status === 'PENDING' && (
                        <span className="text-[11px] text-slate-400">
                          Needs CMO Approval
                        </span>
                      )}

                      {['RECEIVED', 'PARTIAL_RECEIVED'].includes(r.status) && (
                        <span className="text-[11px] font-semibold text-emerald-700">
                          Reconciled
                        </span>
                      )}

                      {['DISPATCHED', 'RECEIVED', 'PARTIAL_RECEIVED'].includes(r.status) && (
                        <button
                          type="button"
                          onClick={() => setChallanRoute(r)}
                          className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-[#0F2942] hover:bg-slate-100"
                        >
                          <FileText className="h-3 w-3" />
                          <span>Challan</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {challanRoute && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Dispatch Challan Preview"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
        >
          <div className="w-full max-w-xl rounded border border-slate-300 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#0F2942] px-5 py-3 text-white">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-teal-300">
                  DVDMS Gate Pass &amp; Delivery Challan
                </div>
                <h4 className="font-mono text-sm font-bold">
                  {challanRoute.challan_no || `CHLN-${challanRoute.transfer_code}`}
                </h4>
              </div>
              <button
                type="button"
                aria-label="Close Challan"
                onClick={() => setChallanRoute(null)}
                className="rounded border border-white/20 p-1 text-white hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-5 text-xs text-slate-800">
              <div className="grid grid-cols-2 gap-3 rounded border border-slate-200 bg-[#F8FAFC] p-3">
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">
                    Dispatching Store (Origin)
                  </div>
                  <div className="font-mono font-bold text-[#0F2942]">
                    {challanRoute.donor_code}
                  </div>
                  <div>{challanRoute.donor_name}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">
                    Receiving Facility (Destination)
                  </div>
                  <div className="font-mono font-bold text-[#0F2942]">
                    {challanRoute.recipient_code}
                  </div>
                  <div>{challanRoute.recipient_name}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">Voucher No.</div>
                  <div className="font-mono font-bold">{challanRoute.transfer_code}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">EDL Drug Code</div>
                  <div className="font-mono font-bold">{challanRoute.edl_code}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">Batch No.</div>
                  <div className="font-mono font-bold">{challanRoute.batch_no}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">Status</div>
                  <div className="font-mono font-bold text-[#0F766E]">
                    {challanRoute.status === 'DISPATCHED' ? 'IN-TRANSIT' : challanRoute.status}
                  </div>
                </div>
              </div>

              <div className="rounded border border-slate-200 p-3">
                <div className="font-bold text-[#0F2942]">{challanRoute.medicine_name}</div>
                <div className="mt-1 grid grid-cols-3 gap-2 font-mono text-[11px]">
                  <div>Approved/Dispatched: {challanRoute.approved_units || challanRoute.offered_units}</div>
                  <div>Received: {challanRoute.received_units}</div>
                  <div>Discrepancy: {challanRoute.discrepancy_units}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 rounded border border-slate-200 bg-slate-50 p-3 text-[11px]">
                <div>
                  <span className="font-bold text-slate-500">Transport Mode: </span>
                  <span className="font-mono font-semibold">{challanRoute.transport_mode}</span>
                </div>
                <div>
                  <span className="font-bold text-slate-500">Distance / ETA: </span>
                  <span className="font-mono font-semibold">
                    {challanRoute.distance_km} km · {challanRoute.eta_minutes} min
                  </span>
                </div>
                <div className="col-span-2">
                  <span className="font-bold text-slate-500">Carrier / Vehicle: </span>
                  <span>{challanRoute.carrier_name || 'Authorized District Health Van'}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-[#F4F6F9] px-5 py-3">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded border border-[#0F2942] bg-[#0F2942] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#1E3A5F]"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print Challan</span>
              </button>
              <button
                type="button"
                onClick={() => setChallanRoute(null)}
                className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

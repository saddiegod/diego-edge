import { cloneElement, useEffect, useId, useRef } from 'react'

const shapes = {
  home: <><path d="M3 10.5 12 3l9 7.5V21H3z"/><path d="M9 21v-7h6v7"/></>,
  sessions: <><rect x="4" y="5" width="16" height="16" rx="3"/><path d="M8 3v4m8-4v4M4 11h16m-12 4h4m-4 3h8"/></>,
  lab: <><path d="M9 3h6m-5 0v7l-6 9a1 1 0 0 0 1 2h14a1 1 0 0 0 1-2l-6-9V3M7 15h10"/><path d="M10 18h.01"/></>,
  mental: <><path d="M20.8 8.4c0 5-8.8 10.6-8.8 10.6S3.2 13.4 3.2 8.4A4.4 4.4 0 0 1 12 7.2a4.4 4.4 0 0 1 8.8 1.2Z"/><path d="M6.5 12h2.7l2-3 2 5 1.6-2h2.7"/></>,
  settings: <><path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2.5" fill="var(--surface)"/><circle cx="15" cy="17" r="2.5" fill="var(--surface)"/></>,
  plus: <path d="M12 5v14M5 12h14"/>,
  arrow: <path d="M5 12h14m-6-6 6 6-6 6"/>,
  search: <><circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5"/></>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
  wallet: <><path d="M20 8V5a1 1 0 0 0-1-1H6a3 3 0 0 0-3 3v11a2 2 0 0 0 2 2h15V8H6a3 3 0 0 1-3-2"/><path d="M20 11h-5a3 3 0 0 0 0 6h5m-5-3h.01"/></>,
  time: <><circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/></>,
  lock: <><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/></>,
  chart: <path d="M4 4v16h16m-12-5 4-4 2 2 5-6"/>,
  note: <><path d="M5 4h10l4 4v12H5zm10 0v5h4M8 12h8m-8 4h5"/></>,
}

export function Icon({ name, size = 20 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {shapes[name]}
  </svg>
}

export function Brand() {
  return <div className="brand"><img src="/icon-192.png" alt="" width="38" height="38" /><span>diego<span className="brand-period">.</span></span></div>
}

export function PageHeading({ title, subtitle, children }) {
  return <header className="page-heading">
    <div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>
    {children}
  </header>
}

export function Card({ title, icon, action, className = '', children }) {
  return <section className={'card ' + className}>
    {title && <header className="card-heading"><h2>{icon && <Icon name={icon} size={18} />}{title}</h2>{action}</header>}
    {children}
  </section>
}

export function Empty({ children }) {
  return <p className="empty">{children}</p>
}

export function Field({ label, children }) {
  const generated = useId()
  const id = children.props.id ?? generated
  return <div className="field"><label htmlFor={id}>{label}</label>{cloneElement(children, { id })}</div>
}

export function TextField({ label, ...props }) {
  return <Field label={label}><input {...props} /></Field>
}

export function MoneyField({ label, ...props }) {
  return <TextField label={label} type="number" inputMode="decimal" step="0.01" min="0" {...props} />
}

export function Options({ values }) {
  return Object.entries(values).map(([key, label]) => <option value={key} key={key}>{label}</option>)
}

export function Dialog({ title, close, children, active = true }) {
  const ref = useRef(null)
  const label = useId()
  useEffect(() => {
    const element = ref.current
    if (active) element.showModal()
    return () => { if (element.open) element.close() }
  }, [active])
  return <dialog ref={ref} aria-labelledby={label} onCancel={(event) => { event.preventDefault(); close() }}>
    <header className="dialog-heading">
      <h2 id={label}>{title}</h2>
      <button type="button" className="icon-button" aria-label="Cerrar" onClick={close}><Icon name="close" /></button>
    </header>
    {children}
  </dialog>
}

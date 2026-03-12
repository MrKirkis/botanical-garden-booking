export default function TourStep({ title, text, children }) {
  return (
    <section className="tour-step">
      <h4>{title}</h4>
      <p className="admin-sub">{text}</p>
      {children}
    </section>
  )
}

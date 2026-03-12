export default function OnboardingChecklist({ items = [] }) {
  if (!items.length) return null

  return (
    <section className="onboarding-checklist">
      <h4>Чеклист смены</h4>
      <ul>
        {items.map((item) => (
          <li key={item.id} className={item.done ? 'done' : ''}>
            <span className="check-dot" aria-hidden="true" />
            <span>{item.label}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

import { useNavigate } from 'react-router-dom'
import OnboardingChecklist from './OnboardingChecklist'
import ActionCard from './ActionCard'

export default function ActionCenter({ items = [], checklistItems = [], tourId }) {
  const navigate = useNavigate()
  if (!items.length && !checklistItems.length) return null

  return (
    <section className="action-center" data-tour-id={tourId}>
      <div className="action-center-header">
        <div>
          <h3>Что делать сегодня</h3>
          <p className="admin-sub">Сначала выполняйте приоритетные задачи, затем переходите к детальной работе.</p>
        </div>
      </div>
      {!!items.length && (
        <div className="action-cards-grid">
          {items.map((item) => (
            <ActionCard
              key={item.id}
              item={item}
              onOpen={() => navigate(item.ctaRoute, { state: item.ctaState })}
            />
          ))}
        </div>
      )}
      <OnboardingChecklist items={checklistItems} />
    </section>
  )
}

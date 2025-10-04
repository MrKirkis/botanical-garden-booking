import './Card.css'

const Card = ({ 
  children, 
  className = '', 
  hover = true,
  ...props 
}) => {
  const cardClasses = `card ${hover ? 'card--hover' : ''} ${className}`.trim()

  return (
    <div className={cardClasses} {...props}>
      {children}
    </div>
  )
}

export default Card

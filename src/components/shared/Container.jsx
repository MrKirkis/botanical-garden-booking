import './Container.css'

const Container = ({ 
  children, 
  className = '', 
  size = 'large',
  ...props 
}) => {
  const containerClasses = `container container--${size} ${className}`.trim()

  return (
    <div className={containerClasses} {...props}>
      {children}
    </div>
  )
}

export default Container

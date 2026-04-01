import { Header, Hero, Tours, Gallery, About, Contacts, Booking } from './components'
import './styles/global.css'

function App() {
  return (
    <div className="App">
      <Header />
      <Hero />
      <Booking />
      <Tours />
      <Gallery />
      <About />
      <Contacts />
    </div>
  )
}

export default App

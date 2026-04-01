import { Header, Hero, Gallery, About, Contacts, Booking } from './components'
import './styles/global.css'

function App() {
  return (
    <div className="App">
      <Header />
      <Hero />
      {/* <Tours /> */}
      <Booking />
      <Gallery />
      <About />
      <Contacts />
    </div>
  )
}

export default App

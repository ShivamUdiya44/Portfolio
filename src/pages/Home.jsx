import { useEffect } from 'react'
import World from '../components/World.jsx'
import Hero from '../components/Hero.jsx'
import ProjectStack from '../components/ProjectStack.jsx'
import SkillsStage from '../components/SkillsStage.jsx'
import About from '../components/About.jsx'
import Leadership from '../components/Leadership.jsx'
import Beyond from '../components/Beyond.jsx'
import Contact from '../components/Contact.jsx'
import Reveal from '../components/Reveal.jsx'
import { person } from '../data/site.js'

export default function Home({ onReplay }) {
  useEffect(() => { document.title = `${person.name} | ${person.role}` }, [])

  return (
    <div className="home">
      <World />
      <div className="home__content">
        <Hero onReplay={onReplay} />

        <section className="section section--stage" id="work" aria-labelledby="work-title" data-world="mid">
          <div className="container">
            <Reveal className="section__head">
              <h2 id="work-title" data-world-shade>Selected work</h2>
              <p data-world-shade>Three platforms, designed, built and deployed end to end.</p>
            </Reveal>
          </div>
          <ProjectStack />
        </section>

        <section className="section section--stage" id="skills" aria-labelledby="skills-title" data-world="mid">
          <div className="container">
            <Reveal className="section__head">
              <h2 id="skills-title" data-world-shade>The stack in motion</h2>
              <p data-world-shade>Pick a skill to see where I've used it. The code is from ChatRoom.</p>
            </Reveal>
          </div>
          <SkillsStage />
        </section>

        <About />
        <Leadership />
        <Beyond />
        <Contact />
      </div>
    </div>
  )
}

const header = document.getElementById('header')
const nav = document.getElementById('nav')
const navToggle = document.getElementById('nav-toggle')
const navLinks = nav.querySelectorAll('a')
const reviews = [...document.querySelectorAll('.review')]
const reviewCurrent = document.getElementById('review-current')
const reviewPrevious = document.getElementById('review-prev')
const reviewNext = document.getElementById('review-next')

let activeReview = 0

const setHeaderState = () => {
  header.classList.toggle('is-scrolled', window.scrollY > 24)
}

const setMenuState = (isOpen) => {
  nav.classList.toggle('is-open', isOpen)
  navToggle.setAttribute('aria-expanded', String(isOpen))
  navToggle.querySelector('.sr-only').textContent = isOpen ? 'Close menu' : 'Open menu'
  document.body.classList.toggle('menu-open', isOpen)
}

navToggle.addEventListener('click', () => {
  setMenuState(navToggle.getAttribute('aria-expanded') !== 'true')
})

navLinks.forEach((link) => {
  link.addEventListener('click', () => setMenuState(false))
})

document.querySelectorAll('a[href^="#"]').forEach((link) => {
  link.addEventListener('click', (event) => {
    const selector = link.getAttribute('href')
    const target = selector && document.querySelector(selector)
    if (!target) return

    event.preventDefault()
    target.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      block: 'start'
    })
    history.replaceState(null, '', selector)
  })
})

window.addEventListener('resize', () => {
  if (window.innerWidth > 1050) setMenuState(false)
})

window.addEventListener('scroll', setHeaderState, { passive: true })
setHeaderState()

const revealObserver = new IntersectionObserver(
  (entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return
      entry.target.classList.add('is-visible')
      observer.unobserve(entry.target)
    })
  },
  { threshold: 0.12, rootMargin: '0px 0px -40px' }
)

document.querySelectorAll('.reveal').forEach((element) => revealObserver.observe(element))

const showReview = (index) => {
  activeReview = (index + reviews.length) % reviews.length
  reviews.forEach((review, reviewIndex) => {
    review.classList.toggle('is-active', reviewIndex === activeReview)
  })
  reviewCurrent.textContent = String(activeReview + 1).padStart(2, '0')
}

reviewPrevious.addEventListener('click', () => showReview(activeReview - 1))
reviewNext.addEventListener('click', () => showReview(activeReview + 1))

document.getElementById('year').textContent = new Date().getFullYear()

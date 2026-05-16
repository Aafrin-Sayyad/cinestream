# CineStream — Movie Discovery App

A Netflix-inspired movie browsing app built with React and the TMDB API.
This was built as part of Sprint 08 of the frontend development residency program.

---

## What This App Does

- Shows a grid of popular movies fetched from TMDB
- You can search for any movie by name
- Scroll to the bottom and more movies load automatically (infinite scroll)
- Click the heart icon on any movie to save it to your favorites
- Favorites are saved in localStorage so they stay even after refresh
- All images use lazy loading so the page stays fast

---

## Tech Stack

- React (with Vite)
- TMDB REST API
- Plain CSS (no frameworks)
- localStorage for favorites
- IntersectionObserver API for infinite scroll

---

## Phases Completed

### Phase 1 — Base
- Fetched popular movies from TMDB API
- Rendered them in a CSS Grid with poster, title, year and rating
- Built a search bar that hits the TMDB search endpoint

### Phase 2 — Performance
- Added infinite scroll using IntersectionObserver
- Added debounce on the search input (500ms delay)
- Added favorites feature with localStorage persistence

---

## How to Run Locally

**Step 1 — Install dependencies**
```
npm install
```

**Step 2 — Start the dev server**
```
npm run dev
```

**Step 3 — Open in browser**
```
http://localhost:5173
```

**Step 4 — Add your TMDB API key**

Paste your TMDB v3 API key in the input at the top and click Save.
Get a free key at https://www.themoviedb.org → Settings → API

---

## Project Structure

```
cinestream/
├── src/
│   ├── App.jsx        ← all the main code lives here
│   ├── main.jsx       ← entry point, dont need to touch this
│   └── index.css      ← global styles
├── index.html
├── package.json
└── vite.config.js
```

---

## Key Concepts Used

### Debouncing
Without debounce, typing "Batman" would fire 6 API calls — one for each letter.
I added a 500ms delay using setTimeout so the API only gets called once the user stops typing.

```js
function useDebounce(val, delay) {
  const [delayed, setDelayed] = useState(val);
  useEffect(() => {
    const timer = setTimeout(() => setDelayed(val), delay);
    return () => clearTimeout(timer);
  }, [val, delay]);
  return delayed;
}
```

### Infinite Scroll
I placed an empty div at the bottom of the movie grid.
The IntersectionObserver watches that div — when it enters the viewport, the next page loads.

```js
const observer = new IntersectionObserver(([entry]) => {
  if (entry.isIntersecting && !isLoading && pg < maxPg) {
    setPg((prev) => prev + 1);
  }
}, { rootMargin: "300px" });
```

### Favorites with localStorage
When a user clicks the heart button, the movie object gets saved to localStorage.
This means favorites persist even after closing or refreshing the browser.

```js
function addOrRemoveFav(movie) {
  const favList = getSavedFavs();
  const alreadySaved = favList.some((m) => m.id === movie.id);
  const newList = alreadySaved
    ? favList.filter((m) => m.id !== movie.id)
    : [...favList, movie];
  localStorage.setItem("my_favs", JSON.stringify(newList));
  return newList;
}
```

### Lazy Loading Images
All movie poster images use the native `loading="lazy"` attribute.
This means images only download when they scroll into view — saves bandwidth and speeds up the initial load.

```jsx
<img src={imgSrc} alt={mov.title} loading="lazy" />
```

---

## API Reference

| Endpoint | Description |
|----------|-------------|
| `/movie/popular` | Gets the current popular movies list |
| `/search/movie?query=` | Searches movies by title |

Base image URL: `https://image.tmdb.org/t/p/w500`

---

## Live Demo

Deployed on Vercel: (https://cinestream-delta-sepia.vercel.app/)

---

## Author

Aafrin Sayyad
Sprint 08 — Frontend Engineering Residency

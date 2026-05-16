# My Thinking Process — CineStream

This file explains how I thought through each feature while building this project.
I wrote this to document my learning and the decisions I made along the way.

---

## Phase 1 — Getting Movies to Show Up

### The problem I had first
I didn't know how to connect to an external API in React.
I had to figure out where to put the fetch call and how to store the response.

### How I figured it out
I used `useEffect` with an empty dependency array `[]` so the fetch only runs once when the page loads.
Then I stored the result in a `useState` variable called `mov`.

```js
useEffect(() => {
  loadMovies("", 1);
}, []);
```

The TMDB API returns an object with a `results` array inside it.
So I had to do `data.results` to get the actual list of movies.

### Showing the poster images
TMDB doesn't give full image URLs — it only gives a path like `/abc123.jpg`.
I had to add the base CDN URL myself:

```js
const IMG_URL = "https://image.tmdb.org/t/p/w500";
const imgSrc = mov.poster_path ? `${IMG_URL}${mov.poster_path}` : null;
```

I also had to handle the case where `poster_path` is null — some movies don't have posters.
I made a fallback div that shows "No Poster" text so the grid doesn't break.

---

## Phase 2 — Search Feature

### First attempt (wrong way)
At first I put the fetch call directly inside the onChange handler of the input.
This meant an API call fired for every single letter typed. That is wasteful and bad for rate limits.

### What debounce means and why I needed it
Debounce means — wait until the user stops typing before doing something.
I made a custom hook called `useDebounce` that uses setTimeout inside a useEffect.
If the user keeps typing, the timeout resets. Only when they pause for 500ms does it actually fire.

```js
// this resets the timer every time val changes
const timer = setTimeout(() => setDelayed(val), delay);
return () => clearTimeout(timer); // cancel previous timer
```

This reduces 6 API calls (one per letter in "Batman") down to just 1.

---

## Phase 2 — Infinite Scroll

### Why not just use a Load More button?
A button works but feels old-fashioned. Infinite scroll feels more modern like actual streaming apps.
The challenge was detecting when the user has scrolled to the bottom.

### How IntersectionObserver works
Instead of listening to scroll events (which fire hundreds of times per second),
I used IntersectionObserver which only fires when a specific element enters or leaves the viewport.

I put an empty invisible div at the very bottom of the movie grid:

```jsx
<div className="scroll-end" ref={bottomRef}>
  {isLoading && <span className="spin" />}
</div>
```

Then I attached an observer to it:

```js
const observer = new IntersectionObserver(([entry]) => {
  if (entry.isIntersecting && !isLoading && pg < maxPg) {
    setPg((prev) => prev + 1);
  }
}, { rootMargin: "300px" });
```

rootMargin of 300px means it starts loading 300px before reaching the bottom.
This gives a smoother experience — movies appear before you actually hit the end.

### Appending instead of replacing
When page 2 loads, I don't want to replace the existing movies — I want to add to them.
That is what the spread operator does here:

```js
setMov((prev) => [...prev, ...(data.results || [])]);
```

prev is the old list, data.results is the new page. Spread combines them into one array.

---

## Phase 2 — Favorites

### Why localStorage and not just useState?
If I used only useState, the favorites would disappear every time the page refreshes.
localStorage saves data permanently in the browser — like a tiny database that lives in the browser.

### How I built it
I wrote helper functions to keep the localStorage logic separate from the component:

```js
function getSavedFavs() {
  const data = localStorage.getItem("my_favs");
  return data ? JSON.parse(data) : [];
}
```

localStorage only stores strings, so I use JSON.stringify when saving
and JSON.parse when reading back.

### Toggle logic
When the heart is clicked:
- If movie is already saved — remove it from the array
- If movie is not saved — add it to the array

```js
const alreadySaved = favList.some((m) => m.id === movie.id);
const newList = alreadySaved
  ? favList.filter((m) => m.id !== movie.id)
  : [...favList, movie];
```

---

## Mistakes I Made and Fixed

**1. useEffect infinite loop**
I accidentally put a state variable inside the dependency array of a useEffect that also updated that variable.
This caused an infinite loop of fetches. Fixed it by being more careful about what goes in the dependency array.

**2. Images breaking the grid**
When poster_path was null, the img tag with an empty src was breaking the card layout.
Fixed it by checking if the path exists before rendering the image, and showing a placeholder div if not.

**3. Page not resetting on new search**
When I typed a new search, the old movies were still showing before new ones loaded.
Fixed it by calling setMov([]) and setPg(1) at the start of every new search.

**4. Favorites not updating visually**
After clicking heart, the icon was not changing immediately even though localStorage updated.
Fixed it by keeping a local liked state inside MovieCard and updating it on click.

---

## What I Would Add Next

- Movie detail page showing description, cast, and trailer
- Filter movies by genre
- Sort by rating or release date
- Skeleton loading cards instead of just a spinner
- Better mobile layout

---

## Resources I Used

- TMDB API docs: https://developer.themoviedb.org/docs
- MDN IntersectionObserver: https://developer.mozilla.org/en-US/docs/Web/API/Intersection_Observer_API
- React useEffect docs: https://react.dev/reference/react/useEffect
- localStorage MDN: https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage

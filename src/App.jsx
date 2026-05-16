import { useState, useEffect, useRef, useCallback } from "react";

// tmdb api base urls
const API_URL = "https://api.themoviedb.org/3";
const IMG_URL = "https://image.tmdb.org/t/p/w500";

// custom hook for debounce - delays search so we dont call api on every keystroke
function useDebounce(val, delay) {
  const [delayed, setDelayed] = useState(val);

  useEffect(() => {
    // wait 500ms after user stops typing then update
    const timer = setTimeout(() => {
      setDelayed(val);
    }, delay);
    return () => clearTimeout(timer); // cleanup
  }, [val, delay]);

  return delayed;
}

// helper functions for favorites using localstorage
function getSavedFavs() {
  const data = localStorage.getItem("my_favs");
  return data ? JSON.parse(data) : [];
}

function updateFavs(arr) {
  localStorage.setItem("my_favs", JSON.stringify(arr));
}

function checkIsFav(id) {
  const favList = getSavedFavs();
  return favList.some((m) => m.id === id);
}

function addOrRemoveFav(movie) {
  const favList = getSavedFavs();
  const alreadySaved = favList.some((m) => m.id === movie.id);
  let newList;
  if (alreadySaved) {
    // remove it
    newList = favList.filter((m) => m.id !== movie.id);
  } else {
    // add it
    newList = [...favList, movie];
  }
  updateFavs(newList);
  return newList;
}

// single movie card component
function MovieCard({ mov, onFavChange }) {
  const [liked, setLiked] = useState(checkIsFav(mov.id));

  const yr = mov.release_date ? mov.release_date.slice(0, 4) : "N/A";
  const rat = mov.vote_average ? mov.vote_average.toFixed(1) : "?";

  // check if poster exists otherwise show placeholder
  const imgSrc = mov.poster_path ? `${IMG_URL}${mov.poster_path}` : null;

  function handleHeartClick() {
    const updated = addOrRemoveFav(mov);
    const nowLiked = updated.some((m) => m.id === mov.id);
    setLiked(nowLiked);
    onFavChange(updated);
  }

  return (
    <div className="card">
      <div className="poster-box">
        {imgSrc ? (
          // lazy loading so images only load when visible
          <img src={imgSrc} alt={mov.title} loading="lazy" />
        ) : (
          // fallback if no poster
          <div className="no-img">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <rect x="2" y="3" width="20" height="14" rx="2" />
              <path d="M8 21h8M12 17v4" />
            </svg>
            <p>No Poster</p>
          </div>
        )}

        {/* overlay shows on hover */}
        <div className="hover-overlay">
          <div className="stars-badge">
            <span className="star-icon">★</span>
            <span>{rat}</span>
          </div>
          <button
            className={`fav-btn ${liked ? "liked" : ""}`}
            onClick={handleHeartClick}
          >
            {liked ? "♥" : "♡"}
          </button>
        </div>
      </div>

      <div className="card-details">
        <h3 className="movie-name">{mov.title}</h3>
        <span className="movie-yr">{yr}</span>
      </div>
    </div>
  );
}

// main app
export default function App() {
  const [apiKey, setApiKey] = useState(() => localStorage.getItem("tmdb_key") || "");
  const [savedKey, setSavedKey] = useState(false);
  const [currentPage, setCurrentPage] = useState("home"); // home or favs
  const [searchText, setSearchText] = useState("");
  const [mov, setMov] = useState([]); // movies list
  const [pg, setPg] = useState(1); // current page number
  const [maxPg, setMaxPg] = useState(1); // total pages from api
  const [isLoading, setIsLoading] = useState(false);
  const [firstLoad, setFirstLoad] = useState(true);
  const [favList, setFavList] = useState(getSavedFavs);
  const [msg, setMsg] = useState(""); // toast message

  // debounced search - only fires after 500ms pause
  const debouncedSearch = useDebounce(searchText, 500);
  const bottomRef = useRef(null); // ref for infinite scroll div
  const searching = debouncedSearch.trim().length > 0;

  function saveApiKey() {
    localStorage.setItem("tmdb_key", apiKey);
    setSavedKey(true);
    showMsg("Key saved!");
    setTimeout(() => setSavedKey(false), 2000);
  }

  function showMsg(text) {
    setMsg(text);
    setTimeout(() => setMsg(""), 2500);
  }

  // fetch movies from tmdb
  const loadMovies = useCallback(async (query, pageNum) => {
    if (!apiKey) return;
    setIsLoading(true);

    try {
      let url = "";
      if (query) {
        // search endpoint
        url = `${API_URL}/search/movie?api_key=${apiKey}&query=${encodeURIComponent(query)}&page=${pageNum}`;
      } else {
        // popular movies endpoint
        url = `${API_URL}/movie/popular?api_key=${apiKey}&page=${pageNum}`;
      }

      const res = await fetch(url);
      const data = await res.json();

      if (data.status_message) {
        throw new Error(data.status_message);
      }

      setMaxPg(data.total_pages || 1);

      if (pageNum === 1) {
        // fresh load - replace movies
        setMov(data.results || []);
      } else {
        // infinite scroll - append to existing list
        setMov((prev) => [...prev, ...(data.results || [])]);
      }
    } catch (err) {
      showMsg("Error: " + (err.message || "Check your API key"));
    } finally {
      setIsLoading(false);
      setFirstLoad(false);
    }
  }, [apiKey]);

  // runs when search text changes or page changes
  useEffect(() => {
    setPg(1);
    setMov([]);
    setFirstLoad(true);
    if (currentPage === "home") {
      loadMovies(debouncedSearch, 1);
    }
  }, [debouncedSearch, currentPage, loadMovies]);

  // load next page when pg changes
  useEffect(() => {
    if (pg === 1) return;
    loadMovies(debouncedSearch, pg);
  }, [pg]);

  // intersection observer for infinite scroll
  useEffect(() => {
    if (currentPage !== "home") return;
    const el = bottomRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        // when bottom div is visible and not already loading
        if (entry.isIntersecting && !isLoading && pg < maxPg) {
          setPg((prev) => prev + 1);
        }
      },
      { rootMargin: "300px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [isLoading, pg, maxPg, currentPage]);

  function handleFavChange(updated) {
    setFavList(updated);
  }

  const noKey = !apiKey;

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Sans:wght@400;500&display=swap');

        * {
          box-sizing: border-box;
          margin: 0;
          padding: 0;
        }

        :root {
          --dark: #0a0a0f;
          --card-bg: #12121a;
          --input-bg: #1a1a26;
          --line: rgba(255,255,255,0.07);
          --red: #e5383b;
          --yellow: #ffd60a;
          --light: #f0f0f5;
          --grey: #6b6b80;
          --br: 10px;
        }

        body {
          background: var(--dark);
          color: var(--light);
          font-family: 'DM Sans', sans-serif;
        }

        .wrapper {
          min-height: 100vh;
          display: flex;
          flex-direction: column;
        }

        /* top navbar */
        .topbar {
          position: sticky;
          top: 0;
          z-index: 100;
          background: rgba(10,10,15,0.93);
          backdrop-filter: blur(14px);
          border-bottom: 1px solid var(--line);
          padding: 0 22px;
          height: 62px;
          display: flex;
          align-items: center;
          gap: 14px;
        }

        .brand {
          font-family: 'Bebas Neue', sans-serif;
          font-size: 26px;
          letter-spacing: 2px;
          color: var(--light);
          flex-shrink: 0;
        }

        .brand-dot { color: var(--red); }

        .search-box {
          flex: 1;
          max-width: 400px;
          position: relative;
        }

        .search-icon {
          position: absolute;
          left: 11px;
          top: 50%;
          transform: translateY(-50%);
          color: var(--grey);
          font-size: 14px;
          pointer-events: none;
        }

        .search-box input {
          width: 100%;
          background: var(--input-bg);
          border: 1px solid var(--line);
          border-radius: 8px;
          padding: 8px 12px 8px 34px;
          color: var(--light);
          font-family: 'DM Sans', sans-serif;
          font-size: 13px;
          outline: none;
        }

        .search-box input:focus {
          border-color: var(--red);
        }

        .search-box input::placeholder { color: var(--grey); }

        .nav-links {
          display: flex;
          gap: 6px;
          margin-left: auto;
        }

        .nav-links button {
          padding: 5px 14px;
          border-radius: 6px;
          border: 1px solid var(--line);
          background: transparent;
          color: var(--grey);
          cursor: pointer;
          font-family: 'DM Sans', sans-serif;
          font-size: 13px;
          font-weight: 500;
          transition: all 0.2s;
        }

        .nav-links button:hover {
          color: var(--light);
          border-color: rgba(255,255,255,0.2);
        }

        .nav-links button.on {
          background: var(--red);
          border-color: var(--red);
          color: #fff;
        }

        /* api key input area */
        .key-bar {
          background: var(--card-bg);
          border-bottom: 1px solid var(--line);
          padding: 10px 22px;
          display: flex;
          align-items: center;
          gap: 10px;
          flex-wrap: wrap;
        }

        .key-bar label {
          font-size: 11px;
          font-weight: 500;
          color: var(--grey);
          text-transform: uppercase;
          letter-spacing: 1px;
          flex-shrink: 0;
        }

        .key-bar input {
          flex: 1;
          min-width: 190px;
          max-width: 360px;
          background: var(--input-bg);
          border: 1px solid var(--line);
          border-radius: 6px;
          padding: 6px 11px;
          color: var(--light);
          font-family: 'DM Sans', sans-serif;
          font-size: 13px;
          outline: none;
        }

        .key-bar input:focus { border-color: var(--red); }

        .key-bar button {
          padding: 6px 16px;
          border-radius: 6px;
          border: none;
          background: var(--red);
          color: #fff;
          cursor: pointer;
          font-family: 'DM Sans', sans-serif;
          font-size: 13px;
          font-weight: 500;
          flex-shrink: 0;
        }

        .key-bar button:hover { opacity: 0.85; }

        .key-bar span {
          font-size: 11px;
          color: var(--grey);
        }

        .key-bar a { color: var(--red); }

        /* main content area */
        .content {
          flex: 1;
          padding: 24px 22px;
        }

        .page-title {
          font-family: 'Bebas Neue', sans-serif;
          font-size: 20px;
          letter-spacing: 2px;
          color: var(--grey);
          margin-bottom: 18px;
        }

        .page-title span { color: var(--light); }

        /* movie grid */
        .movies-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(155px, 1fr));
          gap: 16px;
        }

        /* card styles */
        .card {
          background: var(--card-bg);
          border-radius: var(--br);
          overflow: hidden;
          border: 1px solid var(--line);
          transition: transform 0.2s, box-shadow 0.2s, border-color 0.2s;
          cursor: pointer;
        }

        .card:hover {
          transform: translateY(-4px);
          border-color: rgba(229,56,59,0.4);
          box-shadow: 0 10px 36px rgba(0,0,0,0.5);
        }

        .poster-box {
          position: relative;
          aspect-ratio: 2/3;
          overflow: hidden;
          background: var(--input-bg);
        }

        .poster-box img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
          transition: transform 0.3s;
        }

        .card:hover .poster-box img { transform: scale(1.04); }

        /* no image fallback */
        .no-img {
          width: 100%;
          height: 100%;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 7px;
          color: var(--grey);
        }

        .no-img svg { width: 32px; height: 32px; }
        .no-img p { font-size: 10px; }

        /* overlay that shows on hover */
        .hover-overlay {
          position: absolute;
          inset: 0;
          background: linear-gradient(to top, rgba(0,0,0,0.82) 0%, transparent 52%);
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          padding: 9px;
          opacity: 0;
          transition: opacity 0.25s;
        }

        .card:hover .hover-overlay { opacity: 1; }

        .stars-badge {
          display: flex;
          align-items: center;
          gap: 3px;
          background: rgba(0,0,0,0.6);
          border-radius: 20px;
          padding: 3px 8px;
          font-size: 11px;
          font-weight: 500;
        }

        .star-icon { color: var(--yellow); }

        .fav-btn {
          background: rgba(0,0,0,0.6);
          border: none;
          border-radius: 50%;
          width: 28px;
          height: 28px;
          cursor: pointer;
          font-size: 15px;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #fff;
          transition: all 0.2s;
        }

        .fav-btn:hover { background: var(--red); transform: scale(1.15); }
        .fav-btn.liked { background: var(--red); }

        .card-details {
          padding: 9px 11px 11px;
        }

        .movie-name {
          font-size: 12px;
          font-weight: 500;
          line-height: 1.3;
          overflow: hidden;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          margin-bottom: 3px;
        }

        .movie-yr { font-size: 10px; color: var(--grey); }

        /* bottom loader div for infinite scroll */
        .scroll-end {
          height: 38px;
          display: flex;
          align-items: center;
          justify-content: center;
          margin-top: 20px;
        }

        /* loading spinner */
        .spin {
          width: 20px;
          height: 20px;
          border-radius: 50%;
          border: 2px solid rgba(255,255,255,0.1);
          border-top-color: var(--red);
          animation: spinning 0.7s linear infinite;
          display: inline-block;
        }

        @keyframes spinning { to { transform: rotate(360deg); } }

        /* empty state */
        .empty-box {
          grid-column: 1/-1;
          text-align: center;
          padding: 60px 20px;
          color: var(--grey);
        }

        .empty-box .ico { font-size: 44px; margin-bottom: 10px; }

        .empty-box h2 {
          font-family: 'Bebas Neue', sans-serif;
          font-size: 22px;
          color: var(--light);
          margin-bottom: 5px;
          letter-spacing: 2px;
        }

        .empty-box p { font-size: 13px; }

        /* welcome screen when no key */
        .welcome {
          flex: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 10px;
          padding: 40px 22px;
          text-align: center;
        }

        .welcome .big-icon { font-size: 50px; }

        .welcome h2 {
          font-family: 'Bebas Neue', sans-serif;
          font-size: 26px;
          letter-spacing: 2px;
        }

        .welcome p {
          color: var(--grey);
          font-size: 13px;
          max-width: 360px;
          line-height: 1.6;
        }

        /* toast popup */
        .toast-msg {
          position: fixed;
          bottom: 22px;
          left: 50%;
          transform: translateX(-50%);
          background: var(--input-bg);
          border: 1px solid var(--line);
          border-radius: 8px;
          padding: 9px 18px;
          font-size: 12px;
          color: var(--light);
          box-shadow: 0 6px 28px rgba(0,0,0,0.4);
          z-index: 999;
          white-space: nowrap;
          animation: popUp 0.3s ease;
        }

        @keyframes popUp {
          from { opacity: 0; transform: translateX(-50%) translateY(10px); }
          to   { opacity: 1; transform: translateX(-50%) translateY(0); }
        }

        /* mobile responsive */
        @media (max-width: 580px) {
          .topbar { padding: 0 12px; }
          .brand { font-size: 21px; }
          .content { padding: 16px 12px; }
          .movies-grid {
            grid-template-columns: repeat(auto-fill, minmax(128px, 1fr));
            gap: 11px;
          }
        }
      `}</style>

      <div className="wrapper">

        {/* navbar */}
        <header className="topbar">
          <div className="brand">CINE<span className="brand-dot">●</span>STREAM</div>

          {/* only show search on home page */}
          {currentPage === "home" && (
            <div className="search-box">
              <span className="search-icon">⌕</span>
              <input
                type="text"
                placeholder="Search for a movie..."
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
              />
            </div>
          )}

          <div className="nav-links">
            <button
              className={currentPage === "home" ? "on" : ""}
              onClick={() => setCurrentPage("home")}
            >
              Discover
            </button>
            <button
              className={currentPage === "favs" ? "on" : ""}
              onClick={() => setCurrentPage("favs")}
            >
              ♥ {favList.length > 0 ? favList.length : ""}
            </button>
          </div>
        </header>

        {/* api key input */}
        <div className="key-bar">
          <label>API Key</label>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="Paste your TMDB v3 API key here"
          />
          <button onClick={saveApiKey}>
            {savedKey ? "✓ Saved" : "Save"}
          </button>
          <span>
            Get free key at <a href="https://www.themoviedb.org" target="_blank" rel="noreferrer">themoviedb.org</a> → Settings → API
          </span>
        </div>

        {/* show welcome screen if no api key yet */}
        {noKey ? (
          <div className="welcome">
            <div className="big-icon">🎬</div>
            <h2>Welcome to CineStream</h2>
            <p>Paste your TMDB API key above and hit Save to start browsing movies.</p>
          </div>

        ) : currentPage === "favs" ? (
          // favorites page
          <div className="content">
            <p className="page-title">MY <span>FAVORITES</span></p>
            {favList.length === 0 ? (
              <div className="movies-grid">
                <div className="empty-box">
                  <div className="ico">🤍</div>
                  <h2>Nothing Saved Yet</h2>
                  <p>Hover over any movie and click ♡ to add it here.</p>
                </div>
              </div>
            ) : (
              <div className="movies-grid">
                {favList.map((m) => (
                  <MovieCard key={m.id} mov={m} onFavChange={handleFavChange} />
                ))}
              </div>
            )}
          </div>

        ) : (
          // home / discover page
          <div className="content">
            <p className="page-title">
              {searching
                ? <>SEARCH <span>"{debouncedSearch}"</span></>
                : <>POPULAR <span>MOVIES</span></>
              }
            </p>

            <div className="movies-grid">
              {mov.map((m) => (
                <MovieCard key={m.id} mov={m} onFavChange={handleFavChange} />
              ))}

              {/* empty state */}
              {!isLoading && mov.length === 0 && !firstLoad && (
                <div className="empty-box">
                  <div className="ico">🔍</div>
                  <h2>No Movies Found</h2>
                  <p>Try searching something else.</p>
                </div>
              )}
            </div>

            {/* this div is watched by intersection observer for infinite scroll */}
            <div className="scroll-end" ref={bottomRef}>
              {isLoading && <span className="spin" />}
            </div>
          </div>
        )}

      </div>

      {/* toast notification */}
      {msg && <div className="toast-msg">{msg}</div>}
    </>
  );
}

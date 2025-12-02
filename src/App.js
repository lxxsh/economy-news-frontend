import React, { useEffect, useState } from "react";
import "./App.css";

// 환경에 따라 API_BASE_URL 결정 함수
function getApiBaseUrl() {
  // 1) .env 에서 직접 지정한 값이 있으면 최우선
  if (process.env.REACT_APP_API_BASE_URL) {
    return process.env.REACT_APP_API_BASE_URL;
  }

  // 2) 호스트가 localhost / 127.0.0.1 이면 로컬 백엔드 사용
  if (
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1"
  ) {
    return "http://localhost:8000";
  }

  // 3) 그 외(배포본 등)는 Render 백엔드 사용
  return "https://economy-news-backend.onrender.com";
}

const API_BASE_URL = getApiBaseUrl();

// 저장 기능 ON/OFF 플래그
// - 기본값: true (환경변수 안 넣으면 true)
// - 배포 환경에서 REACT_APP_FEATURE_SAVE_ENABLED=false 로 넣으면 라이트 버전
const FEATURE_SAVE_ENABLED =
  process.env.REACT_APP_FEATURE_SAVE_ENABLED !== "false";

function buildQuery(params) {
  const searchParams = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      searchParams.append(key, value);
    }
  });

  return searchParams.toString();
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function highlightText(text, keyword) {
  if (!keyword || !text) return text;

  const regex = new RegExp(`(${escapeRegExp(keyword)})`, "gi");
  const parts = text.split(regex);

  return parts.map((part, idx) =>
    part.toLowerCase() === keyword.toLowerCase() ? (
      <span key={idx} className="highlight">
        {part}
      </span>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

function App() {
  const [activeTab, setActiveTab] = useState("search"); // 'search' | 'top' | 'saved'

  const [filters, setFilters] = useState({
    category: "korea",
    keyword: "",
    from_date: "",
    to_date: "",
    sort: "desc",
    size: 10,
  });

  const [appliedFilters, setAppliedFilters] = useState({
    category: "korea",
    keyword: "",
    from_date: "",
    to_date: "",
    sort: "desc",
    size: 10,
  });

  const [page, setPage] = useState(1);
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [topItems, setTopItems] = useState([]);
  const [topLoading, setTopLoading] = useState(false);
  const [topError, setTopError] = useState("");

  // 저장 탭 상태 (라이트 버전에서는 UI만 안 쓰고, 상태 있어도 상관 없음)
  const [savedItems, setSavedItems] = useState([]);
  const [savedMeta, setSavedMeta] = useState({
    page: 1,
    size: 10,
    total_count: 0,
  });
  const [savedLoading, setSavedLoading] = useState(false);
  const [savedError, setSavedError] = useState("");

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({
      ...prev,
      [name]: name === "size" ? Number(value) : value,
    }));
  };

  const handleSearch = (e) => {
    e.preventDefault();
    setPage(1);
    setAppliedFilters({ ...filters });
    setActiveTab("search");
  };

  const handlePageChange = (newPage) => {
    if (!meta) return;
    if (newPage < 1) return;
    if (meta.page_count > 0 && newPage > meta.page_count) return;
    setPage(newPage);
  };

  // 검색 탭 뉴스 요청
  useEffect(() => {
    if (activeTab !== "search") return;

    const fetchNews = async () => {
      try {
        setLoading(true);
        setError("");

        const query = buildQuery({
          category: appliedFilters.category,
          keyword: appliedFilters.keyword,
          from_date: appliedFilters.from_date,
          to_date: appliedFilters.to_date,
          sort: appliedFilters.sort,
          page,
          size: appliedFilters.size,
        });

        const url = `${API_BASE_URL}/news?${query}`;

        const res = await fetch(url);
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(
            errData.detail || "뉴스를 불러오는 중 오류가 발생했습니다."
          );
        }

        const data = await res.json();
        setItems(data.items || []);
        setMeta(data.meta || null);
      } catch (err) {
        console.error(err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchNews();
  }, [activeTab, appliedFilters, page]);

  // TOP 10 뉴스 요청
  useEffect(() => {
    if (activeTab !== "top") return;
    if (topItems.length > 0) return;

    const fetchTop = async () => {
      try {
        setTopLoading(true);
        setTopError("");

        const url = `${API_BASE_URL}/news/top?limit=10&sort=desc`;
        const res = await fetch(url);
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(
            errData.detail ||
              "TOP 헤드라인을 불러오는 중 오류가 발생했습니다."
          );
        }

        const data = await res.json();
        setTopItems(data || []);
      } catch (err) {
        console.error(err);
        setTopError(err.message);
      } finally {
        setTopLoading(false);
      }
    };

    fetchTop();
  }, [activeTab, topItems.length]);

  // 저장된 뉴스 목록 요청
  const fetchSavedNews = async (page = 1, size = 10) => {
    if (!FEATURE_SAVE_ENABLED) return; // 라이트 버전에서는 사용 안 함

    try {
      setSavedLoading(true);
      setSavedError("");

      const query = buildQuery({ page, size });
      const url = `${API_BASE_URL}/saved-news?${query}`;

      const res = await fetch(url);
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(
          errData.detail || "저장된 뉴스를 불러오는 중 오류가 발생했습니다."
        );
      }

      const data = await res.json();
      setSavedItems(data.items || []);
      setSavedMeta({
        page: data.page,
        size: data.size,
        total_count: data.total_count,
      });
    } catch (err) {
      console.error(err);
      setSavedError(err.message);
    } finally {
      setSavedLoading(false);
    }
  };

  useEffect(() => {
    if (!FEATURE_SAVE_ENABLED) return;
    if (activeTab === "saved") {
      fetchSavedNews(savedMeta.page, savedMeta.size);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const handleSavedPageChange = (newPage) => {
    if (!FEATURE_SAVE_ENABLED) return;
    if (newPage < 1) return;
    const maxPage =
      savedMeta.total_count > 0
        ? Math.ceil(savedMeta.total_count / savedMeta.size)
        : 0;
    if (maxPage > 0 && newPage > maxPage) return;
    fetchSavedNews(newPage, savedMeta.size);
  };

  const handleSaveNews = async (news, categoryForSearchTab = null) => {
    if (!FEATURE_SAVE_ENABLED) {
      alert("공개 버전에서는 저장 기능이 비활성화되어 있습니다.");
      return;
    }

    try {
      const payload = {
        title: news.title,
        content: news.content,
        link: news.link,
        source: news.source,
        category: categoryForSearchTab, // search 탭이면 korea/global
        published: news.published,
        published_date: news.published_date,
      };

      const res = await fetch(`${API_BASE_URL}/saved-news`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || "저장 중 오류가 발생했습니다.");
      }

      await res.json();
      alert("뉴스가 Elasticsearch에 저장되었습니다.");
    } catch (err) {
      console.error(err);
      alert("저장 실패: " + err.message);
    }
  };

  // ✅ 저장된 뉴스 삭제
  const handleDeleteSavedNews = async (id) => {
    if (!FEATURE_SAVE_ENABLED) return;

    const ok = window.confirm("정말 이 뉴스를 삭제하시겠습니까?");
    if (!ok) return;

    try {
      const res = await fetch(`${API_BASE_URL}/saved-news/${id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(
          errData.detail || "삭제 중 오류가 발생했습니다."
        );
      }

      // 응답은 { status: "ok" } 형태
      await res.json();

      // 프론트 상태에서 바로 제거
      setSavedItems((prev) => prev.filter((item) => item.id !== id));
      setSavedMeta((prev) => ({
        ...prev,
        total_count: prev.total_count > 0 ? prev.total_count - 1 : 0,
      }));
    } catch (err) {
      console.error(err);
      alert("삭제 실패: " + err.message);
    }
  };

  const renderSourceLabel = (source) => {
    if (source === "bbc") return "BBC";
    if (source === "reuters") return "Reuters";
    if (source === "cnbc") return "CNBC";
    if (source === "hankyung") return "한국경제";
    if (source === "mk") return "매일경제";
    if (source === "yonhap") return "연합뉴스";
    return "Unknown";
  };

  const stripAndTrimContent = (content) => {
    if (!content) return "";
    const cleaned = content.replace(/<[^>]+>/g, "");
    if (cleaned.length <= 200) return cleaned;
    return cleaned.slice(0, 200) + "...";
  };

  return (
    <div className="app">
      <header className="app-header">
        <h1>경제 뉴스 브라우저</h1>
        <p className="app-subtitle">
          글로벌 + 한국 경제 뉴스 필터 조회 · TOP 10
          {FEATURE_SAVE_ENABLED && " · 저장 기능"}
        </p>
      </header>

      <main className="app-main">
        {/* 탭 */}
        <nav className="tab-nav">
          <button
            className={`tab-btn ${activeTab === "search" ? "active" : ""}`}
            onClick={() => setActiveTab("search")}
          >
            검색 모드
          </button>
          <button
            className={`tab-btn ${activeTab === "top" ? "active" : ""}`}
            onClick={() => setActiveTab("top")}
          >
            TOP 10 헤드라인
          </button>
          {FEATURE_SAVE_ENABLED && (
            <button
              className={`tab-btn ${activeTab === "saved" ? "active" : ""}`}
              onClick={() => setActiveTab("saved")}
            >
              저장한 뉴스
            </button>
          )}
        </nav>

        {/* 검색 탭 */}
        {activeTab === "search" && (
          <>
            <section className="filter-section">
              <form className="filter-form" onSubmit={handleSearch}>
                <div className="filter-row">
                  <div className="filter-group">
                    <label>카테고리</label>
                    <select
                      name="category"
                      value={filters.category}
                      onChange={handleFilterChange}
                    >
                      <option value="korea">
                        국내 (한국경제/매일경제/연합뉴스)
                      </option>
                      <option value="global">
                        해외 (BBC/Reuters/CNBC)
                      </option>
                    </select>
                  </div>

                  <div className="filter-group">
                    <label>키워드</label>
                    <input
                      type="text"
                      name="keyword"
                      placeholder="예: 금리, 환율, 수출..."
                      value={filters.keyword}
                      onChange={handleFilterChange}
                    />
                  </div>
                </div>

                <div className="filter-row">
                  <div className="filter-group">
                    <label>시작 날짜</label>
                    <input
                      type="date"
                      name="from_date"
                      value={filters.from_date}
                      onChange={handleFilterChange}
                    />
                  </div>

                  <div className="filter-group">
                    <label>종료 날짜</label>
                    <input
                      type="date"
                      name="to_date"
                      value={filters.to_date}
                      onChange={handleFilterChange}
                    />
                  </div>

                  <div className="filter-group">
                    <label>정렬</label>
                    <select
                      name="sort"
                      value={filters.sort}
                      onChange={handleFilterChange}
                    >
                      <option value="desc">최신순</option>
                      <option value="asc">오래된순</option>
                    </select>
                  </div>

                  <div className="filter-group">
                    <label>페이지당 개수</label>
                    <select
                      name="size"
                      value={filters.size}
                      onChange={handleFilterChange}
                    >
                      <option value={5}>5</option>
                      <option value={10}>10</option>
                      <option value={20}>20</option>
                    </select>
                  </div>
                </div>

                <div className="filter-actions">
                  <button type="submit" className="btn-primary">
                    검색
                  </button>
                </div>
              </form>
            </section>

            {loading && <div className="info-box">불러오는 중...</div>}
            {error && <div className="error-box">에러: {error}</div>}

            {meta && (
              <section className="meta-section">
                <div className="meta-item">
                  <strong>총 결과:</strong> {meta.total_count}건
                </div>
                <div className="meta-item">
                  <strong>페이지:</strong> {meta.page} / {meta.page_count || 1}
                </div>
                <div className="meta-item">
                  <strong>현재 페이지 기사 수:</strong> {meta.result_count}건
                </div>
              </section>
            )}

            <section className="news-section">
              {items.length === 0 && !loading && !error && (
                <div className="info-box">조건에 맞는 뉴스가 없습니다.</div>
              )}

              <div className="news-list">
                {items.map((news) => (
                  <article
                    key={news.id + (news.link || "")}
                    className="news-card"
                  >
                    <header className="news-card-header">
                      <div className="news-source">
                        {renderSourceLabel(news.source)}
                      </div>
                      <div className="news-date">
                        {news.published_date ||
                          news.published ||
                          "날짜 정보 없음"}
                      </div>
                    </header>

                    <h2 className="news-title">
                      {highlightText(
                        news.title,
                        appliedFilters.keyword?.trim()
                      )}
                    </h2>

                    <p className="news-content">
                      {stripAndTrimContent(news.content)
                        ? highlightText(
                            stripAndTrimContent(news.content),
                            appliedFilters.keyword?.trim()
                          )
                        : "내용이 없습니다."}
                    </p>

                    <footer className="news-footer">
                      {news.link && (
                        <a
                          href={news.link}
                          target="_blank"
                          rel="noreferrer"
                          className="btn-link"
                        >
                          원문 보기
                        </a>
                      )}
                      {FEATURE_SAVE_ENABLED && (
                        <button
                          className="btn-secondary btn-save"
                          onClick={() =>
                            handleSaveNews(
                              news,
                              appliedFilters.category || null
                            )
                          }
                        >
                          저장
                        </button>
                      )}
                    </footer>
                  </article>
                ))}
              </div>
            </section>

            {meta && meta.page_count > 0 && (
              <section className="pagination-section">
                <button
                  className="btn-secondary"
                  onClick={() => handlePageChange(meta.page - 1)}
                  disabled={meta.page <= 1}
                >
                  ◀ 이전
                </button>

                <span className="pagination-info">
                  {meta.page} / {meta.page_count || 1}
                </span>

                <button
                  className="btn-secondary"
                  onClick={() => handlePageChange(meta.page + 1)}
                  disabled={
                    meta.page_count === 0 || meta.page >= meta.page_count
                  }
                >
                  다음 ▶
                </button>
              </section>
            )}
          </>
        )}

        {/* TOP 10 탭 */}
        {activeTab === "top" && (
          <>
            {topLoading && <div className="info-box">TOP 10 불러오는 중...</div>}
            {topError && <div className="error-box">에러: {topError}</div>}

            {!topLoading && !topError && (
              <section className="news-section">
                <h2 className="top-title">주요 경제 헤드라인 TOP 10</h2>
                {topItems.length === 0 && (
                  <div className="info-box">헤드라인을 가져오지 못했습니다.</div>
                )}

                <div className="news-list">
                  {topItems.map((news) => (
                    <article
                      key={"top-" + news.id + (news.link || "")}
                      className="news-card"
                    >
                      <header className="news-card-header">
                        <div className="news-source">
                          {renderSourceLabel(news.source)}
                        </div>
                        <div className="news-date">
                          {news.published_date ||
                            news.published ||
                            "날짜 정보 없음"}
                        </div>
                      </header>

                      <h2 className="news-title">{news.title}</h2>

                      <p className="news-content">
                        {stripAndTrimContent(news.content) ||
                          "내용이 없습니다."}
                      </p>

                      <footer className="news-footer">
                        {news.link && (
                          <a
                            href={news.link}
                            target="_blank"
                            rel="noreferrer"
                            className="btn-link"
                          >
                            원문 보기
                          </a>
                        )}
                        {FEATURE_SAVE_ENABLED && (
                          <button
                            className="btn-secondary btn-save"
                            onClick={() => handleSaveNews(news, null)}
                          >
                            저장
                          </button>
                        )}
                      </footer>
                    </article>
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        {/* 저장한 뉴스 탭 (라이트 버전에서는 아예 안 렌더링) */}
        {FEATURE_SAVE_ENABLED && activeTab === "saved" && (
          <>
            {savedLoading && (
              <div className="info-box">저장된 뉴스 불러오는 중...</div>
            )}
            {savedError && <div className="error-box">에러: {savedError}</div>}

            {!savedLoading && !savedError && (
              <section className="news-section">
                <h2 className="top-title">저장한 뉴스 목록</h2>
                {savedItems.length === 0 && (
                  <div className="info-box">저장된 뉴스가 없습니다.</div>
                )}

                <div className="news-list">
                  {savedItems.map((news) => (
                    <article key={"saved-" + news.id} className="news-card">
                      <header className="news-card-header">
                        <div className="news-source">
                          {renderSourceLabel(news.source)}
                          {news.category && ` · ${news.category}`}
                        </div>
                        <div className="news-date">
                          {news.published_date ||
                            news.published ||
                            "날짜 정보 없음"}
                        </div>
                      </header>

                      <h2 className="news-title">{news.title}</h2>

                      <p className="news-content">
                        {stripAndTrimContent(news.content) ||
                          "내용이 없습니다."}
                      </p>

                      <footer className="news-footer">
                        {news.link && (
                          <a
                            href={news.link}
                            target="_blank"
                            rel="noreferrer"
                            className="btn-link"
                          >
                            원문 보기
                          </a>
                        )}
                        <button
                          className="btn-secondary btn-delete"
                          onClick={() => handleDeleteSavedNews(news.id)}
                        >
                          삭제
                        </button>
                      </footer>
                    </article>
                  ))}
                </div>

                {savedMeta.total_count > savedMeta.size && (
                  <section className="pagination-section">
                    <button
                      className="btn-secondary"
                      onClick={() =>
                        handleSavedPageChange(savedMeta.page - 1)
                      }
                      disabled={savedMeta.page <= 1}
                    >
                      ◀ 이전
                    </button>

                    <span className="pagination-info">
                      {savedMeta.page} /{" "}
                      {savedMeta.total_count > 0
                        ? Math.ceil(savedMeta.total_count / savedMeta.size)
                        : 1}
                    </span>

                    <button
                      className="btn-secondary"
                      onClick={() =>
                        handleSavedPageChange(savedMeta.page + 1)
                      }
                      disabled={
                        savedMeta.total_count === 0 ||
                        savedMeta.page >=
                          Math.ceil(savedMeta.total_count / savedMeta.size)
                      }
                    >
                      다음 ▶
                    </button>
                  </section>
                )}
              </section>
            )}
          </>
        )}
      </main>

      <footer className="app-footer">
        <span>Backend: FastAPI · (옵션) Elasticsearch · Frontend: React</span>
      </footer>
    </div>
  );
}

export default App;

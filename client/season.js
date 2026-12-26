// Trang trí theo mùa. Nạp ngay trong <head>, trước khi trang vẽ, để không chớp màu.
// Mốc theo tiết khí (lập xuân, lập hạ, lập thu, lập đông) làm tròn về đầu tháng.
(() => {
  const SEASONS = ["xuan", "ha", "thu", "dong"];
  const KEY = "love_season";
  const root = document.documentElement;

  function currentSeason(date = new Date()) {
    const month = Number(
      new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Ho_Chi_Minh",
        month: "numeric",
      }).format(date),
    );
    // Tháng 2-4 xuân, 5-7 hạ, 8-10 thu, 11-1 đông.
    return SEASONS[Math.floor(((month + 10) % 12) / 3)];
  }

  // Mùa người xem tự chọn chỉ nhớ trong thẻ đang mở, lần sau trang lại theo lịch.
  function chosenSeason() {
    const fromUrl = new URLSearchParams(location.search).get("season");
    if (SEASONS.includes(fromUrl)) return fromUrl;
    try {
      const saved = sessionStorage.getItem(KEY);
      return SEASONS.includes(saved) ? saved : null;
    } catch {
      return null;
    }
  }

  function paint(season) {
    root.dataset.season = season;
    const paper = getComputedStyle(root).getPropertyValue("--paper").trim();
    if (paper)
      document.querySelector('meta[name="theme-color"]').content = paper;
    for (const button of document.querySelectorAll("[data-season-pick]")) {
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.seasonPick === season),
      );
    }
  }

  function pick(season) {
    try {
      if (season === currentSeason()) sessionStorage.removeItem(KEY);
      else sessionStorage.setItem(KEY, season);
    } catch {
      // Trình duyệt chặn lưu trữ thì vẫn đổi được trong trang này.
    }
    paint(season);
    document.dispatchEvent(new CustomEvent("season:change"));
  }

  const start = chosenSeason() || currentSeason();
  root.dataset.season = start;
  document.addEventListener("DOMContentLoaded", () => paint(start));
  document.addEventListener("click", (event) => {
    const button = event.target.closest?.("[data-season-pick]");
    if (button) pick(button.dataset.seasonPick);
  });

  window.LoveSeason = { currentSeason };
})();

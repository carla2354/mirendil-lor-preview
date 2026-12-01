// Fetches published roles from Ashby's public Job Posting API and renders them
// in the Mirendil style. The actual application happens on Ashby (applyUrl).
// Docs: https://developers.ashbyhq.com/docs/public-job-posting-api
(function () {
  const el = document.getElementById("jobs");
  if (!el) return;

  const board = (el.dataset.board || "").trim();
  const boardUrl = board ? `https://jobs.ashbyhq.com/${encodeURIComponent(board)}` : "#";
  const apiUrl = `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(
    board
  )}?includeCompensation=true`;

  const status = (html) => {
    el.innerHTML = `<p class="jobs__status">${html}</p>`;
  };

  if (!board || board === "YOUR_BOARD") {
    status("Set your Ashby job board name to display open roles.");
    return;
  }

  fetch(apiUrl, { headers: { Accept: "application/json" } })
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    })
    .then((data) => render(data.jobs || []))
    .catch((err) => {
      console.error("Ashby job board fetch failed:", err);
      status(
        `We couldn't load roles right now. ` +
          `<a href="${boardUrl}" target="_blank" rel="noopener">View them on Ashby &#8599;</a>`
      );
    });

  function render(jobs) {
    const listed = jobs.filter((j) => j.isListed !== false);
    if (!listed.length) {
      status("No open roles right now &mdash; check back soon.");
      return;
    }

    // Group by department, preserving first-seen order.
    const groups = new Map();
    listed.forEach((j) => {
      const dept = j.department || "Other";
      if (!groups.has(dept)) groups.set(dept, []);
      groups.get(dept).push(j);
    });

    const html = Array.from(groups.entries())
      .map(([dept, roles]) => {
        const rows = roles.map(rowHtml).join("");
        return `<section class="jobs__group">
            <h2 class="jobs__dept">${esc(dept)}<span class="jobs__count">${roles.length}</span></h2>
            <div class="jobs__list">${rows}</div>
          </section>`;
      })
      .join("");

    el.innerHTML = html;
  }

  function rowHtml(j) {
    const meta = [j.location, fmtWorkplace(j.workplaceType, j.isRemote), fmtType(j.employmentType)]
      .filter(Boolean)
      .join(" &middot; ");
    const comp =
      j.compensation && j.compensation.compensationTierSummary
        ? `<span class="job__comp">${esc(j.compensation.compensationTierSummary)}</span>`
        : "";
    const href = `/careers/role/?id=${encodeURIComponent(j.id)}`;
    return `<a class="job" href="${esc(href)}">
        <span class="job__main">
          <span class="job__title">${esc(j.title)}</span>
          <span class="job__meta">${meta}</span>
        </span>
        <span class="job__aside">${comp}<span class="job__arrow" aria-hidden="true">&#8594;</span></span>
      </a>`;
  }

  function fmtType(t) {
    return (
      {
        FullTime: "Full-time",
        PartTime: "Part-time",
        Intern: "Internship",
        Contract: "Contract",
        Temporary: "Temporary",
      }[t] || t || ""
    );
  }

  function fmtWorkplace(w, isRemote) {
    if (w) return { Remote: "Remote", OnSite: "On-site", Hybrid: "Hybrid" }[w] || w;
    return isRemote ? "Remote" : "";
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(
      /[&<>"]/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])
    );
  }
})();

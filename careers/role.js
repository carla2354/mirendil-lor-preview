// Renders a single Ashby role on /careers/role/?id=<job-id>.
(function () {
  const el = document.getElementById("role");
  if (!el) return;

  const board = (el.dataset.board || "mirendil").trim();
  const id = new URLSearchParams(window.location.search).get("id");
  const boardUrl = `https://jobs.ashbyhq.com/${encodeURIComponent(board)}`;
  const apiUrl = `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(
    board
  )}?includeCompensation=true`;

  const status = (html) => {
    el.innerHTML = `<p class="jobs__status">${html}</p>`;
  };

  if (!id) {
    status(`Role not found. <a href="/mirendil-lor-preview/careers/">Back to Join us</a>`);
    return;
  }

  fetch(apiUrl, { headers: { Accept: "application/json" } })
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    })
    .then((data) => {
      const job = (data.jobs || []).find((j) => j.id === id);
      if (!job || job.isListed === false) {
        status(`This role is no longer available. <a href="/mirendil-lor-preview/careers/">Back to Join us</a>`);
        return;
      }
      render(job);
    })
    .catch((err) => {
      console.error("Ashby role fetch failed:", err);
      status(
        `We couldn't load this role right now. ` +
          `<a href="${boardUrl}" target="_blank" rel="noopener">View on Ashby &#8599;</a>`
      );
    });

  function render(j) {
    const meta = [j.location, fmtWorkplace(j.workplaceType, j.isRemote), fmtType(j.employmentType)]
      .filter(Boolean)
      .join(" · ");
    const comp =
      j.compensation && j.compensation.compensationTierSummary
        ? esc(j.compensation.compensationTierSummary)
        : "";
    const apply = j.applyUrl || j.jobUrl || boardUrl;

    document.title = `${j.title} — Mirendil`;

    el.innerHTML = `
      <p class="section__num section__num--center">3.0</p>
      <h1 class="section__title section__title--center">${esc(j.title)}</h1>
      <p class="role__meta">${esc(meta)}${comp ? ` · ${comp}` : ""}</p>
      <div class="role__body">${j.descriptionHtml || ""}</div>
      <div class="actions role__actions">
        <a class="btn btn--join" href="${esc(apply)}" target="_blank" rel="noopener">
          <span>Apply</span>
          <span class="btn__icon" aria-hidden="true">&#8594;</span>
        </a>
      </div>
      <p class="role__apply-note">Opens in a new tab — use ← above to return to Join us.</p>
    `;

    // Ashby controls their own pages (no Mirendil ←). Open those links in a
    // new tab so this role page — and its back control — stay available.
    el.querySelectorAll(".role__body a[href]").forEach((a) => {
      try {
        const url = new URL(a.href, window.location.origin);
        if (url.hostname.endsWith("ashbyhq.com")) {
          a.setAttribute("target", "_blank");
          a.setAttribute("rel", "noopener");
        }
      } catch (_) {
        /* ignore invalid hrefs */
      }
    });
  }

  function fmtType(t) {
    return (
      {
        FullTime: "Full-time",
        PartTime: "Part-time",
        Intern: "Internship",
        Contract: "Contract",
        Temporary: "Temporary",
      }[t] ||
      t ||
      ""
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

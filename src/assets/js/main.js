document.addEventListener('DOMContentLoaded', () => {
  // Мобільне меню
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.querySelector('.navlinks');
  if (toggle && nav) {
    toggle.addEventListener('click', () => {
      const isOpen = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(isOpen));
      toggle.textContent = isOpen ? '✕' : '☰';
    });
  }

  // ===== Кабінет учня =====
  const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbyzM6G7jYgSU7W3KoHVzoPXjGfpv-jsbRysW_iHK7N9L6OFIeGiKuQ-3jpDZLj9HpnusQ/exec";  // ← важливий рядок

  const loginSection = document.getElementById("login-section");
  const dashSection = document.getElementById("dashboard-section");
  const loginForm = document.getElementById("login-form");
  const statusEl = document.getElementById("login-status");
  const loginBtn = document.getElementById("login-btn");

  // Якщо ми не на сторінці кабінету — виходимо
  if (!loginForm) return;

  function paymentClass(status) {
    const s = String(status || "").toLowerCase();
    if (s.includes("оплачено")) return "ok";
    if (s.includes("нагадати")) return "warn";
    if (s.includes("борг")) return "bad";
    return "";
  }

  function renderDashboard(data) {
    document.getElementById("student-name").textContent = data.student_name || "—";

    const container = document.getElementById("courses-container");
    container.innerHTML = "";

    (data.records || []).forEach((rec, idx) => {
      const attRows = (rec.attendance || []).map(r => `
        <tr>
          <td>${r.date}</td>
          <td><span class="badge ${r.status === "Пропуск" ? "miss" : ""}">${r.status}</span></td>
        </tr>
      `).join("") || '<tr><td colspan="2" style="color:var(--muted);">Немає записів.</td></tr>';

      const card = document.createElement("div");
      card.className = "card course-card";
      card.style.marginBottom = "20px";
      card.innerHTML = `
        <div class="course-head">
          <div>
            <div class="eyebrow">${rec.course || rec.sheet_name}</div>
            <h2 style="margin:4px 0 0;font-size:22px;">${rec.location || "—"}</h2>
          </div>
          <div class="pay-badge ${paymentClass(rec.payment_status)}">${rec.payment_status || "—"}</div>
        </div>

        <div class="grid3" style="margin:16px 0;">
          <div>
            <div class="eyebrow">Статус</div>
            <div class="stat-num" style="font-size:20px;">${rec.active_status || "—"}</div>
          </div>
          <div>
            <div class="eyebrow">Відвідано</div>
            <div class="stat-num" style="font-size:20px;">${rec.attended_total ?? 0}</div>
          </div>
          <div>
            <div class="eyebrow">Місячні</div>
            <div class="stat-num" style="font-size:18px;">${(rec.monthly_totals || []).join(" · ") || "—"}</div>
          </div>
        </div>

        <details ${idx === 0 ? "open" : ""}>
          <summary style="cursor:pointer;font-weight:600;margin-bottom:10px;">Відвідуваність за датами</summary>
          <div class="tbl-wrap">
            <table>
              <thead><tr><th>Дата</th><th>Статус</th></tr></thead>
              <tbody>${attRows}</tbody>
            </table>
          </div>
        </details>
      `;
      container.appendChild(card);
    });

    loginSection.classList.add("hidden");
    dashSection.classList.remove("hidden");
  }

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const phone = document.getElementById("phone").value.trim();
    const password = document.getElementById("password").value.trim();
    loginBtn.disabled = true;
    statusEl.className = "status-msg";
    statusEl.textContent = "";

    try {
      const res = await fetch(SCRIPT_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action: "login", phone, password })
      });
      const data = await res.json();
      if (data.ok) {
        sessionStorage.setItem("itexp_journal", JSON.stringify(data));
        renderDashboard(data);
      } else {
        statusEl.textContent = data.error || "Помилка входу.";
        statusEl.className = "status-msg err";
      }
    } catch (err) {
      statusEl.textContent = "Помилка з'єднання. Спробуйте пізніше.";
      statusEl.className = "status-msg err";
    } finally {
      loginBtn.disabled = false;
    }
  });

  document.getElementById("logout-btn").addEventListener("click", () => {
    sessionStorage.removeItem("itexp_journal");
    dashSection.classList.add("hidden");
    loginSection.classList.remove("hidden");
    loginForm.reset();
  });

  // Автоматичний вхід, якщо вже був логін у цій вкладці
  const saved = sessionStorage.getItem("itexp_journal");
  if (saved) {
    try { renderDashboard(JSON.parse(saved)); } catch (e) {}
  }
});

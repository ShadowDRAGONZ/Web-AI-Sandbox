// public/app.js - OmniBrowser Frontend Controller

document.addEventListener("DOMContentLoaded", () => {
  const targetUrlInput = document.getElementById("targetUrl");
  const btnLaunch = document.getElementById("btnLaunch");
  const btnRefresh = document.getElementById("btnRefresh");
  const btnCopyMcp = document.getElementById("btnCopyMcp");
  const screenImage = document.getElementById("screenImage");
  const activeUrlDisplay = document.getElementById("activeUrlDisplay");
  const consoleLogsStream = document.getElementById("consoleLogsStream");
  const networkTableBody = document.getElementById("networkTableBody");
  const consoleCount = document.getElementById("consoleCount");
  const networkCount = document.getElementById("networkCount");
  const interventionBanner = document.getElementById("interventionBanner");
  const interventionReason = document.getElementById("interventionReason");
  const btnResolveIntervention = document.getElementById("btnResolveIntervention");
  const mcpConfigSnippet = document.getElementById("mcpConfigSnippet");

  // Hiển thị domain thật cho cấu hình MCP
  const currentHost = window.location.origin;
  mcpConfigSnippet.innerHTML = `<code>{
  "mcpServers": {
    "omnibrowser": {
      "url": "${currentHost}/sse"
    }
  }
}</code>`;

  // 1. Sao chép link MCP SSE
  btnCopyMcp.addEventListener("click", () => {
    const sseUrl = `${currentHost}/sse`;
    navigator.clipboard.writeText(sseUrl).then(() => {
      btnCopyMcp.innerText = "✅ Copied!";
      setTimeout(() => (btnCopyMcp.innerText = "📋 Copy MCP URL"), 2000);
    });
  });

  // 2. Chuyển Tab trong DevTools Drawer
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".tab-content").forEach((c) => c.classList.remove("active"));
      btn.classList.add("active");
      const targetId = btn.getAttribute("data-tab");
      document.getElementById(targetId)?.classList.add("active");
    });
  });

  // 3. Khởi chạy Web URL
  async function launchUrl() {
    let url = targetUrlInput.value.trim();
    if (!url) return;
    if (!url.startsWith("http://") && !url.startsWith("https://")) {
      url = "https://" + url;
    }

    btnLaunch.disabled = true;
    btnLaunch.innerText = "⏳ Đang nạp...";

    try {
      const res = await fetch("/api/launch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });

      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch (jsonErr) {
        throw new Error(`Cloudflare Worker trả về lỗi HTTP ${res.status}: ${text}`);
      }

      if (!res.ok || data.status === "error") {
        throw new Error(data.error || `Lỗi HTTP ${res.status}`);
      }

      activeUrlDisplay.innerText = data.currentUrl || url;
      
      // Nếu có ảnh chụp trực tiếp từ response thì gán luôn
      if (data.screenshot) {
        screenImage.src = data.screenshot;
      } else {
        await refreshScreenshot();
      }
    } catch (err) {
      console.error("Launch error:", err);
      alert("Không thể khởi chạy trang web: " + err.message);
    } finally {
      btnLaunch.disabled = false;
      btnLaunch.innerText = "🚀 Khởi Chạy";
    }
  }

  btnLaunch.addEventListener("click", launchUrl);
  targetUrlInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") launchUrl();
  });

  // 4. Cập nhật Screenshot Viewport
  async function refreshScreenshot() {
    try {
      const timestamp = Date.now();
      screenImage.src = `/api/screenshot?t=${timestamp}`;
    } catch (e) {
      console.error("Error refreshing screenshot:", e);
    }
  }

  btnRefresh.addEventListener("click", refreshScreenshot);

  // 5. Cập nhật Logs & Trạng thái từ Server (Polling mỗi 2 giây)
  async function pollStatus() {
    try {
      const res = await fetch("/api/status");
      if (!res.ok) return;
      const data = await res.json();

      // Cập nhật URL và title
      if (data.currentUrl && data.currentUrl !== "about:blank") {
        activeUrlDisplay.innerText = data.currentUrl;
      }

      // Xử lý cờ can thiệp người dùng (Human-in-the-Loop)
      if (data.isHumanInterventionRequested) {
        interventionBanner.classList.remove("hidden");
        interventionReason.innerText = data.interventionReason || "AI cần người dùng xử lý trên giao diện.";
      } else {
        interventionBanner.classList.add("hidden");
      }

      // Cập nhật Console Logs
      if (data.consoleLogs && Array.isArray(data.consoleLogs)) {
        consoleCount.innerText = data.consoleLogs.length;
        if (data.consoleLogs.length > 0) {
          consoleLogsStream.innerHTML = data.consoleLogs
            .slice(-30)
            .map((log) => {
              const colorClass = log.type === "error" ? "text-red" : log.type === "warn" ? "text-yellow" : "text-main";
              const time = new Date(log.timestamp).toLocaleTimeString();
              return `<div class="log-line ${colorClass}">[${time}] [${log.type.toUpperCase()}] ${escapeHtml(log.text)}</div>`;
            })
            .join("");
        }
      }

      // Cập nhật Network Traffic
      if (data.networkLogs && Array.isArray(data.networkLogs)) {
        networkCount.innerText = data.networkLogs.length;
        if (data.networkLogs.length > 0) {
          networkTableBody.innerHTML = data.networkLogs
            .slice(-15)
            .map((net) => {
              const statusClass = net.status && net.status >= 400 ? "text-red" : "text-muted";
              return `<tr>
                <td><strong>${net.method}</strong></td>
                <td class="${statusClass}">${net.status || "..."}</td>
                <td title="${escapeHtml(net.url)}">${truncate(net.url, 45)}</td>
                <td>${net.resourceType}</td>
              </tr>`;
            })
            .join("");
        }
      }
    } catch (err) {
      // Bỏ qua lỗi polling mạng nhẹ
    }
  }

  // 6. Xử lý nút Done Human Takeover
  btnResolveIntervention.addEventListener("click", async () => {
    try {
      await fetch("/api/resolve-intervention", { method: "POST" });
      interventionBanner.classList.add("hidden");
      await refreshScreenshot();
    } catch (e) {
      alert("Lỗi khi xác nhận: " + e.message);
    }
  });

  // Helpers
  function escapeHtml(str) {
    return (str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function truncate(str, len) {
    if (!str) return "";
    return str.length > len ? str.substring(0, len) + "..." : str;
  }

  // Khởi động loop
  setInterval(pollStatus, 2500);
  setInterval(refreshScreenshot, 5000); // Tự động làm mới ảnh mỗi 5s
});

(function () {
  "use strict";

  // URL for events data file
  var EVENTS_DATA_URL = "data/events.json";

  // Category meta-data for rendering badges, icons, etc.
  var CATEGORY_META = {
    Music: { cardBadge: "bg-primary", carouselBadge: "bg-warning text-dark", icon: "fa-music" },
    Sport: { cardBadge: "bg-success", carouselBadge: "bg-success", icon: "fa-basketball" },
    Culture: { cardBadge: "bg-info text-dark", carouselBadge: "bg-info text-dark", icon: "fa-masks-theater" },
    Education: { cardBadge: "bg-secondary", carouselBadge: "bg-secondary", icon: "fa-graduation-cap" },
    Charity: { cardBadge: "bg-danger", carouselBadge: "bg-danger", icon: "fa-hand-holding-heart" },
    Film: { cardBadge: "bg-warning text-dark", carouselBadge: "bg-info text-dark", icon: "fa-film" },
    Food: { cardBadge: "bg-danger", carouselBadge: "bg-danger", icon: "fa-utensils" },
  };

  // Get meta-data for a given category, or a default
  function metaForCategory(cat) {
    return (
      CATEGORY_META[cat] || {
        cardBadge: "bg-secondary",
        carouselBadge: "bg-secondary",
        icon: "fa-calendar-day",
      }
    );
  }

  // Escape HTML special characters to prevent XSS
  function esc(text) {
    if (text == null) return "";
    var d = document.createElement("div");
    d.textContent = String(text);
    return d.innerHTML;
  }

  // Very basic email validation regex
  function validateEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  // Fetch the events from the JSON file, parse and sort by date
  function fetchEvents() {
    return fetch(EVENTS_DATA_URL)
      .then(function (res) {
        if (!res.ok) throw new Error("Failed to load " + EVENTS_DATA_URL);
        return res.json();
      })
      .then(function (data) {
        var list = data && data.events ? data.events : [];
        return list.slice().sort(function (a, b) {
          return String(a.date).localeCompare(String(b.date));
        });
      });
  }

  // Create a sorted list of unique event categories from an event array
  function uniqueCategories(events) {
    var set = {};
    events.forEach(function (e) {
      if (e.category) set[e.category] = true;
    });
    return Object.keys(set).sort();
  }

  // Populate a <select> element (category filter) with all categories and "All"
  function populateCategorySelect(selectEl, categories) {
    if (!selectEl) return;
    var keep = selectEl.querySelector('option[value=""]');
    selectEl.innerHTML = "";
    if (keep) selectEl.appendChild(keep);
    else {
      var all = document.createElement("option");
      all.value = "";
      all.textContent = "All categories";
      selectEl.appendChild(all);
    }
    categories.forEach(function (c) {
      var o = document.createElement("option");
      o.value = c;
      o.textContent = c;
      selectEl.appendChild(o);
    });
  }

  // Create a column DOM element for a single event in the events list/grid
  function createEventListColumn(ev) {
    var m = metaForCategory(ev.category);
    var summary = ev.summary || ev.description || "";
    var col = document.createElement("div");
    col.className = "col-12 col-md-6 col-lg-4";
    col.setAttribute("data-event-item", "");
    col.dataset.title = ev.title;
    col.dataset.desc = summary;
    col.dataset.category = ev.category || "";
    col.dataset.location = ev.location || "";
    col.dataset.date = ev.date || "";

    col.innerHTML =
      '<div class="card h-100 shadow-sm position-relative">' +
      '<img src="' +
      esc(ev.image) +
      '" alt="" class="card-img-top event-card-img">' +
      '<div class="card-body d-flex flex-column">' +
      '<span class="badge ' +
      m.cardBadge +
      ' mb-2 card-category-badge"><i class="fa-solid ' +
      m.icon +
      '" aria-hidden="true"></i> ' +
      esc(ev.category) +
      "</span>" +
      '<h2 class="card-title h5">' +
      esc(ev.title) +
      "</h2>" +
      '<div class="mb-2 text-muted small">' +
      '<i class="fa-regular fa-calendar" aria-hidden="true"></i> ' +
      esc(ev.dateLabel || ev.date) +
      "<br>" +
      '<i class="fa-solid fa-location-dot" aria-hidden="true"></i> ' +
      esc(ev.location) +
      "</div>" +
      '<p class="card-text flex-grow-1 small">' +
      esc(summary) +
      "</p>" +
      '<a href="event.html?id=' +
      esc(ev.id) +
      '" class="btn btn-outline-primary mt-auto stretched-link">Details</a>' +
      "</div></div>";

    // Set image alt text properly
    var img = col.querySelector("img");
    if (img) img.alt = ev.title || "";

    return col;
  }

  // Create a column DOM element for a single event in the recent events (home grid)
  function createRecentCardColumn(ev) {
    var m = metaForCategory(ev.category);
    var summary = ev.summary || ev.description || "";
    var col = document.createElement("div");
    col.className = "col-12 col-md-6 col-lg-3";
    col.setAttribute("data-recent-card", "");
    col.dataset.category = ev.category || "";

    col.innerHTML =
      '<div class="card h-100 shadow-sm position-relative">' +
      '<img src="' +
      esc(ev.image) +
      '" alt="" class="card-img-top event-card-img">' +
      '<div class="card-body">' +
      '<span class="badge ' +
      m.cardBadge +
      ' mb-2">' +
      esc(ev.category) +
      "</span>" +
      '<div class="card-title fw-bold">' +
      esc(ev.title) +
      "</div>" +
      '<div class="text-muted small mb-2">' +
      esc(ev.dateLabel || ev.date) +
      " · " +
      esc(ev.location) +
      "</div>" +
      '<p class="card-text small">' +
      esc(summary) +
      "</p>" +
      '<a href="event.html?id=' +
      esc(ev.id) +
      '" class="btn btn-outline-primary btn-sm stretched-link">Details</a>' +
      "</div></div>";

    // Set image alt text properly
    var img = col.querySelector("img");
    if (img) img.alt = ev.title || "";

    return col;
  }

  // Render the featured events carousel with indicators and images
  function renderFeaturedCarousel(events) {
    var carouselEl = document.getElementById("featuredCarousel");
    var innerEl = document.getElementById("featuredCarouselInner");
    var indicatorsEl = document.getElementById("featuredCarouselIndicators");
    if (!carouselEl || !innerEl || !indicatorsEl) return;

    // Get featured events, fallback to first 3 if none marked
    var featured = events.filter(function (e) {
      return e.featured;
    });
    if (featured.length === 0) featured = events.slice(0, 3);

    // Reset Bootstrap carousel instance if needed
    if (typeof bootstrap !== "undefined" && bootstrap.Carousel) {
      var inst = bootstrap.Carousel.getInstance(carouselEl);
      if (inst) inst.dispose();
    }

    indicatorsEl.innerHTML = "";
    innerEl.innerHTML = "";

    // If still no featured, show empty state
    if (featured.length === 0) {
      innerEl.innerHTML =
        '<div class="carousel-item active"><div class="p-5 text-center text-muted">No featured events in data.</div></div>';
      return;
    }

    // Render each featured event in carousel
    featured.forEach(function (ev, i) {
      var m = metaForCategory(ev.category);
      var imgSrc = ev.imageHero || ev.image || "";
      var capLine = esc(ev.dateLabel || ev.date) + " · " + esc(ev.location);

      var item = document.createElement("div");
      item.className = "carousel-item" + (i === 0 ? " active" : "");
      item.innerHTML =
        '<img src="' +
        esc(imgSrc) +
        '" class="d-block w-100 carousel-img" alt="">' +
        '<div class="carousel-caption text-start">' +
        '<span class="badge ' +
        m.carouselBadge +
        ' mb-2">' +
        esc(ev.category) +
        "</span>" +
        '<h3 class="h5 mb-1">' +
        esc(ev.title) +
        "</h3>" +
        '<p class="small mb-2 d-none d-md-block">' +
        capLine +
        "</p>" +
        '<a href="event.html?id=' +
        esc(ev.id) +
        '" class="btn btn-sm btn-light">View details</a>' +
        "</div></div>";
      item.querySelector("img").alt = ev.title || "";
      innerEl.appendChild(item);

      // Add slide indicator button
      var btn = document.createElement("button");
      btn.type = "button";
      btn.setAttribute("data-bs-target", "#featuredCarousel");
      btn.setAttribute("data-bs-slide-to", String(i));
      btn.setAttribute("aria-label", "Slide " + (i + 1));
      if (i === 0) {
        btn.className = "active";
        btn.setAttribute("aria-current", "true");
      }
      indicatorsEl.appendChild(btn);
    });

    // Initialize Bootstrap carousel
    if (typeof bootstrap !== "undefined" && bootstrap.Carousel) {
      bootstrap.Carousel.getOrCreateInstance(carouselEl, { interval: 5000, ride: "carousel" });
    }
  }

  // Render category filter buttons on the home page
  function renderHomeCategoryFilters(categories) {
    var wrap = document.getElementById("homeCategoryFilters");
    if (!wrap) return;
    wrap.innerHTML = "";

    // "All" filter button
    var allBtn = document.createElement("button");
    allBtn.type = "button";
    allBtn.className = "btn btn-sm btn-outline-secondary filter-badge active";
    allBtn.setAttribute("data-home-filter", "");
    allBtn.textContent = "All";
    wrap.appendChild(allBtn);

    // Create a button for each category
    categories.forEach(function (c) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "btn btn-sm btn-outline-secondary filter-badge";
      b.setAttribute("data-home-filter", c);
      b.textContent = c;
      wrap.appendChild(b);
    });
  }

  // Add interaction for home page recent events filter buttons
  function attachHomeRecentFilters() {
    var recentGrid = document.getElementById("recentEventsGrid");
    if (!recentGrid) return;

    // Show/hide cards for selected category
    function filterRecent(cat) {
      var cards = recentGrid.querySelectorAll("[data-recent-card]");
      var badges = document.querySelectorAll("#homeCategoryFilters [data-home-filter]");

      cards.forEach(function (card) {
        var c = card.dataset.category || "";
        var show = !cat || c === cat;
        card.classList.toggle("d-none", !show);
      });
      badges.forEach(function (b) {
        var isAll = b.getAttribute("data-home-filter") === "";
        var match = b.getAttribute("data-home-filter") === (cat || "");
        b.classList.toggle("active", (isAll && !cat) || match);
      });
    }

    // Listen for clicks on all filter buttons
    document.querySelectorAll("#homeCategoryFilters [data-home-filter]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var val = btn.getAttribute("data-home-filter") || "";
        filterRecent(val);
      });
    });
  }

  // Add filters and filtering behavior to the event listing (catalog) page
  function attachEventsListingFilters(container) {
    var form = document.getElementById("filterForm");
    var searchInput = document.getElementById("searchInput");
    var categorySelect = document.getElementById("categorySelect");
    var locationInput = document.getElementById("locationInput");
    var dateInput = document.getElementById("dateInput");
    var noResults = document.getElementById("eventsNoResults");

    // Filter visible events based on filters/search
    function applyFilters(e) {
      if (e) e.preventDefault();
      var q = (searchInput && searchInput.value ? searchInput.value : "").toLowerCase().trim();
      var cat = categorySelect && categorySelect.value ? categorySelect.value : "";
      var loc = (locationInput && locationInput.value ? locationInput.value : "").toLowerCase().trim();
      var dateVal = dateInput && dateInput.value ? dateInput.value : "";

      var items = container.querySelectorAll("[data-event-item]");
      var visible = 0;
      items.forEach(function (el) {
        var title = (el.dataset.title || "").toLowerCase();
        var desc = (el.dataset.desc || "").toLowerCase();
        var category = el.dataset.category || "";
        var location = (el.dataset.location || "").toLowerCase();
        var date = el.dataset.date || "";

        var show = true;
        if (q && title.indexOf(q) === -1 && desc.indexOf(q) === -1) show = false;
        if (cat && category !== cat) show = false;
        if (loc && location.indexOf(loc) === -1) show = false;
        if (dateVal && date !== dateVal) show = false;

        el.classList.toggle("d-none", !show);
        if (show) visible += 1;
      });

      // Show/hide "no results"
      if (noResults) noResults.classList.toggle("d-none", visible > 0);
    }

    // Preset filters from query parameters (e.g. category in URL)
    var params = new URLSearchParams(window.location.search);
    var presetCat = params.get("category");
    if (presetCat && categorySelect) {
      var opt = Array.from(categorySelect.options).find(function (o) {
        return o.value === presetCat;
      });
      if (opt) categorySelect.value = presetCat;
    }

    // Attach events to the filter form and input elements
    if (form) form.addEventListener("submit", applyFilters);
    if (categorySelect) categorySelect.addEventListener("change", applyFilters);
    if (dateInput) dateInput.addEventListener("change", applyFilters);
    if (searchInput) {
      searchInput.addEventListener("input", function () {
        clearTimeout(searchInput._debounce);
        searchInput._debounce = setTimeout(applyFilters, 220);
      });
    }
    if (locationInput) {
      locationInput.addEventListener("input", function () {
        clearTimeout(locationInput._debounce);
        locationInput._debounce = setTimeout(applyFilters, 220);
      });
    }

    // Run initial filter on page load
    applyFilters();
  }

  // Show an error message if loading events fails
  function showLoadError(message) {
    var els = document.querySelectorAll("[data-events-error]");
    els.forEach(function (el) {
      el.textContent = message || "Could not load events.";
      el.classList.remove("d-none");
    });
  }

  // DOMContentLoaded – entry point: fetch events, render page blocks, attach event handlers
  document.addEventListener("DOMContentLoaded", function () {
    var eventsContainer = document.getElementById("eventsContainer");
    var needsData = Boolean(
      document.getElementById("featuredCarouselInner") ||
        document.getElementById("recentEventsGrid") ||
        (eventsContainer && eventsContainer.getAttribute("data-load-events") === "true")
    );

    // If page doesn't need events data, just set up minimal interactions
    if (!needsData) {
      attachLegacyHomeFilters();
      attachContactForm();
      return;
    }

    // Fetch events data, then update UI based on page type
    fetchEvents()
      .then(function (events) {
        var cats = uniqueCategories(events);

        // Render event card grid on event-listing page
        if (eventsContainer && eventsContainer.getAttribute("data-load-events") === "true") {
          eventsContainer.innerHTML = "";
          events.forEach(function (ev) {
            eventsContainer.appendChild(createEventListColumn(ev));
          });
          populateCategorySelect(document.getElementById("categorySelect"), cats);
          attachEventsListingFilters(eventsContainer);
        }

        // Render featured events carousel (if exists)
        if (document.getElementById("featuredCarouselInner")) {
          renderFeaturedCarousel(events);
        }

        // Render recent events grid + filter buttons on home page
        if (document.getElementById("recentEventsGrid")) {
          renderHomeCategoryFilters(cats);
          var grid = document.getElementById("recentEventsGrid");
          grid.innerHTML = "";
          events.forEach(function (ev) {
            grid.appendChild(createRecentCardColumn(ev));
          });
          attachHomeRecentFilters();
        }
      })
      .catch(function () {
        // Fallback/error UI if data fetch fails
        showLoadError(
          "Could not load data/events.json. Use a local web server (e.g. Live Server) so the file can be fetched."
        );
        if (eventsContainer && eventsContainer.getAttribute("data-load-events") === "true") {
          eventsContainer.innerHTML =
            '<div class="col-12"><p class="text-muted mb-0">Events will appear here once the data file loads.</p></div>';
        }
      });

    // Always attach the contact form logic (if present)
    attachContactForm();
  });

  // Support for old home page markup: attaches filter on static home grid if loaded before events system
  function attachLegacyHomeFilters() {
    var recentGrid = document.getElementById("recentEventsGrid");
    if (!recentGrid) return;
    var cards = recentGrid.querySelectorAll("[data-recent-card]");
    if (!cards.length) return;
    var badges = document.querySelectorAll("[data-home-filter]");

    // Show/hide home cards based on chosen filter
    function filterRecent(cat) {
      cards.forEach(function (card) {
        var c = card.dataset.category || "";
        var show = !cat || c === cat;
        card.classList.toggle("d-none", !show);
      });
      badges.forEach(function (b) {
        var isAll = b.getAttribute("data-home-filter") === "";
        var match = b.getAttribute("data-home-filter") === (cat || "");
        b.classList.toggle("active", (isAll && !cat) || match);
      });
    }

    // Listen/filter on click for each badge
    badges.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var val = btn.getAttribute("data-home-filter") || "";
        filterRecent(val);
      });
    });
  }

  // Attach contact form validation and submission messages
  function attachContactForm() {
    var contactForm = document.getElementById("contactForm");
    if (!contactForm) return;

    contactForm.addEventListener("submit", function (event) {
      event.preventDefault();

      var alertDiv = document.getElementById("formAlert");
      if (alertDiv) alertDiv.innerHTML = "";

      var nameEl = document.getElementById("contactName");
      var emailEl = document.getElementById("contactEmail");
      var messageEl = document.getElementById("contactMessage");
      var name = nameEl ? nameEl.value.trim() : "";
      var email = emailEl ? emailEl.value.trim() : "";
      var message = messageEl ? messageEl.value.trim() : "";

      // Validate all fields; collect error messages
      var errorMsg = "";
      if (!name) errorMsg += "Name is required.<br>";
      if (!email) errorMsg += "Email is required.<br>";
      else if (!validateEmail(email)) errorMsg += "Please enter a valid email address.<br>";
      if (!message) errorMsg += "Message is required.<br>";

      // Show error alert if needed
      if (errorMsg && alertDiv) {
        alertDiv.innerHTML =
          '<div class="alert alert-danger alert-dismissible fade show" role="alert">' +
          "<strong>Submission failed:</strong><br>" +
          errorMsg +
          '<button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button></div>';
        return;
      }

      // Show success message and reset form
      if (alertDiv) {
        alertDiv.innerHTML =
          '<div class="alert alert-success alert-dismissible fade show" role="alert">' +
          "<strong>Message sent!</strong> Thank you for contacting us. We will get back to you soon." +
          '<button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button></div>';
      }

      contactForm.reset();
    });
  }
})();

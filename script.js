  // Initializing variables
  var groupData;
  var loadFailed = false;
  var pendingSearch = null; // Search requested before the data finished loading

  // Loading Data
  d3.csv("groups.csv", function(data) {

    // Store the loaded data in a variable
    groupData = data;
    loadFailed = !data;
    showLoadStatus();
    showGroupCount();
    if (pendingSearch) {
      runSearch(pendingSearch);
    }
  })

  // Run a search now, or as soon as the data has loaded
  function runSearch(search) {
    document.body.classList.remove("home");
    if (groupData) {
      pendingSearch = null;
      search();
    } else {
      pendingSearch = search;
      showLoadStatus();
    }
  }

  // Say whether the data is still loading, or failed to load
  function showLoadStatus() {
    var message = "";
    if (loadFailed) {
      message = "couldn't load the groups, try refreshing the page..";
    } else if (!groupData) {
      message = "loading groups..";
    }
    clearResults();
    showMessage(message);
    document.getElementById("group-count").textContent = message;
  }

  // Show a line of text where the results go
  function showMessage(message) {
    document.getElementById("results-container").textContent = message;
  }

  // Say how many groups there are, and from when, under the title
  function showGroupCount() {
    if (!groupData) {
      return;
    }
    var found = groupData.filter(function(group) {
      return group.Date !== "N/A";
    });
    if (found.length === 0) {
      return;
    }
    var monthAndYear = function(group) {
      return group.Date.replace(/^\d+ /, "").replace(",", "");
    };
    document.getElementById("group-count").textContent = found.length.toLocaleString("en-US") +
      " groups, from " + monthAndYear(found[0]) + " to " + monthAndYear(found[found.length - 1]) + ".";
  }

  // Defining languages
  var english = /[a-zA-Z]/;
  var korean = /[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F\uA960-\uA97F\uAC00-\uD7A3]/;
  var russian = /[\u0400-\u04FF]/;
  var chinese = /[\u4E00-\u9FFF\u3400-\u4DBF]/;
  var japanese = /[\u3040-\u309F\u30A0-\u30FF\u31F0-\u31FF\u4E00-\u9FFF]/;
  var arabic = /[\u0600-\u06FF\u0750-\u077F]/;
  var hindi = /[\u0900-\u097F]/;
  var numbers = /[0-9]/;

  // Get the current date
  var currentDate = new Date();

  // Format the current date as YYYY-MM-DD
  var year = currentDate.getFullYear();
  var month = (currentDate.getMonth() + 1).toString().padStart(2, "0");
  var day = currentDate.getDate().toString().padStart(2, "0");
  var formattedCurrentDate = `${year}-${month}-${day}`;

  // Initializing other variables
  var language = "any";
  var length = "any";
  var startDate = new Date("");
  var endDate = new Date("");
  var matching = false;
  var temp;
  var maxPerPage = 15;
  var currentPage = 1;

  // Function to apply settings
  function applySettings() {
    language = document.getElementById("language").value;
    length = document.getElementById("length").value;
    startDate = new Date(document.getElementById("start-date").value);
    endDate = new Date(document.getElementById("end-date").value);
    matching = document.getElementById("matching-checkbox").checked;
    endDate.setDate(endDate.getDate() + 1);
  }

  // Filtering by Tag
  function filterByTag() {
    currentPage = 1;
    var containsRadioButton = document.getElementById("contains").checked;
    var query = document.getElementById("search-bar").value;
    var regex = languageRegex()
    var mode = "tag"
    temp = filterByLength(mode)
    var filteredGroups = temp.filter(function(group) {
      if (containsRadioButton && language === "any") {
        return (group.Tag.toLowerCase().includes(query.toLowerCase()))
      } else if (containsRadioButton && language !== "any") {
        return (group.Tag.toLowerCase().includes(query.toLowerCase()) && regex.test(group.Tag))
      } else {
        return (group.Tag.toLowerCase() === query.toLowerCase() && (language === "any" || regex.test(group.Tag)))
      }
    });
    displayResults(filteredGroups);
  }

  // Filtering by Name
  function filterByName() {
    currentPage = 1;
    var containsRadioButton = document.getElementById("contains").checked;
    var query = document.getElementById("search-bar").value;
    var regex = languageRegex()
    var mode = "name"
    temp = filterByLength(mode)
    var filteredGroups = temp.filter(function(group) {
      if (containsRadioButton && language === "any") {
        return (group.Name.toLowerCase().includes(query.toLowerCase()))
      } else if (containsRadioButton && language !== "any") {
        return (group.Name.toLowerCase().includes(query.toLowerCase()) && regex.test(group.Name))
      } else {
        return (group.Name.toLowerCase() === query.toLowerCase() && (language === "any" || regex.test(group.Name)))
      }
    });
    displayResults(filteredGroups);
  }

  // Set the languageRegex based on the selected language
  function languageRegex() {
    if (language === "english") {
      return english;
    } else if (language === "korean") {
      return korean;
    } else if (language === "russian") {
      return russian;
    } else if (language === "chinese") {
      return chinese;
    } else if (language === "japanese") {
      return japanese;
    } else if (language === "arabic") {
      return arabic;
    } else if (language === "hindi") {
      return hindi;
    } else if (language === "numbers") {
      return numbers;
    }
  }

  // Filtering by Length of Name/Tag
  function filterByLength(mode) {
    temp = filterByDate()
    return temp.filter(function(group) {
      if (length === "any") {
        return true
      } else if (mode === "tag") {
        return (group.Tag.length === parseInt(length))
      } else {
        return (group.Name.length === parseInt(length))
      }
    });
  }

  // Filtering by Date
  function filterByDate() {
    temp = filterByMatching()
    return temp.filter(function(group) {
      if ((isNaN(Date.parse(startDate)) && isNaN(Date.parse(endDate)))) {
        return true
      } else if (isNaN(Date.parse(startDate)) && !(isNaN(Date.parse(endDate)))) {
        var curr = new Date(group.Date)
        return (curr <= endDate)
      } else if (!(isNaN(Date.parse(startDate))) && isNaN(Date.parse(endDate))) {
        var curr = new Date(group.Date)
        return (curr >= startDate)
      } else {
        var curr = new Date(group.Date)
        return (curr >= startDate && curr <= endDate)
      }
    });
  }

  // Filtering by seeing if Name and Tag match
  function filterByMatching() {
    return groupData.filter(function(group) {
      if (matching) {
        return (group.Name.toLowerCase() === group.Tag.toLowerCase() && group.Date !== "N/A")
      } else {
        return (group.Date !== "N/A")
      }
    });
  }

  // Empty the results, the summary line and the page buttons
  function clearResults() {
    document.getElementById("results-container").textContent = "";
    document.getElementById("summary").textContent = "";
    document.getElementById("pagination-container").textContent = "";
  }

  // Displaying results
  function displayResults(results) {
    clearResults();
    if (results.length === 0) {
      showMessage("no results found..");
      return;
    }
    var totalPages = Math.ceil(results.length / maxPerPage);
    var count = document.createElement("strong");
    count.textContent = results.length.toLocaleString("en-US") + (results.length === 1 ? " group" : " groups");
    var summary = document.getElementById("summary");
    summary.appendChild(count);
    summary.appendChild(document.createTextNode(" Page " + currentPage.toLocaleString("en-US") + " of " + totalPages.toLocaleString("en-US")));
    resultCreation(results, document.getElementById("results-container"));
    if (totalPages > 1) {
      paginationCreation(results, totalPages);
    }
  }

  // Add an element with text to a parent. Names and tags can contain "<", so always use textContent
  function addText(parent, type, className, text) {
    var element = document.createElement(type);
    element.className = className;
    element.textContent = text;
    parent.appendChild(element);
    return element;
  }

  // Creating displays for each group. The whole card links to the group's Steam page
  function resultCreation(results, container) {
    var startIndex = (currentPage - 1) * maxPerPage;
    results.slice(startIndex, startIndex + maxPerPage).forEach(function(group) {
      var card = document.createElement("a");
      card.className = "result";
      card.href = "https://steamcommunity.com/gid/" + group["Group ID"];
      card.target = "_blank";
      card.rel = "noopener";
      addText(card, "h2", "result-name", group["Name"]);
      if (group["Tag"].trim()) {
        addText(card, "span", "result-tag", group["Tag"]);
      }
      var details = addText(card, "span", "result-details", "");
      addText(details, "span", "", group["Date"].replace(",", ""));
      addText(details, "span", "", "ID " + group["Group ID"]);
      container.appendChild(card);
    });
  }

  // Creating pagination buttons
  function paginationCreation(results, totalPages) {
    var container = document.getElementById("pagination-container");

    function goTo(page) {
      currentPage = Math.min(totalPages, Math.max(1, page));
      closeMenu();
      window.scrollTo(0, 0);
      displayResults(results);
    }

    function addButton(label, icon, page) {
      var button = addText(container, "button", "pagination-button", icon ? "" : page);
      button.type = "button";
      button.setAttribute("aria-label", label);
      if (icon) {
        addText(button, "i", "fa-solid " + icon, "");
      }
      button.onclick = function() {
        goTo(page);
      };
      return button;
    }

    addButton("First page", "fa-angles-left", 1);
    addButton("Previous page", "fa-angle-left", currentPage - 1);

    // Page #'s, five at a time with the current page in the middle
    var lower = Math.max(1, Math.min(currentPage - 2, totalPages - 4));
    var upper = Math.min(totalPages, lower + 4);
    for (var i = lower; i <= upper; i++) {
      var pageButton = addButton("Page " + i, "", i);
      if (i === currentPage) {
        pageButton.classList.add("active");
        pageButton.setAttribute("aria-current", "page");
      }
    }

    addButton("Next page", "fa-angle-right", currentPage + 1);
    addButton("Last page", "fa-angles-right", totalPages);

    // "Go to page" box
    var toForm = document.createElement("form");
    toForm.className = "to-form";
    var toLabel = addText(toForm, "label", "", "Go to page");
    var toBar = document.createElement("input");
    toBar.id = "to-bar";
    toBar.inputMode = "numeric";
    toLabel.appendChild(toBar);
    addText(toForm, "button", "pagination-button", "Go");
    toForm.onsubmit = function(event) {
      event.preventDefault();
      var page = parseInt(toBar.value);
      if (page >= 1 && page <= totalPages) { // Do nothing if invalid input
        goTo(page);
      }
    };
    container.appendChild(toForm);
  }

  // Opening and closing the settings menu
  function setMenu(open) {
    document.getElementById("menu").classList.toggle("menu-active", open);
    document.getElementById("cogwheel-button").setAttribute("aria-expanded", open);
  }

  function closeMenu() {
    setMenu(false);
  }

  // Show how many settings are on, next to the cogwheel
  function showSettingsCount() {
    var on = [language !== "any", length !== "any", !isNaN(startDate), !isNaN(endDate), matching].filter(Boolean).length;
    document.getElementById("settings-count").textContent = on || "";
  }

  // UPON LOADING
  window.onload=function(){

    var menu = document.getElementById("menu");

    if (!groupData) {
      showLoadStatus();
    }

    // Setting max date
    var maxDate = document.getElementById("end-date");
    maxDate.setAttribute("max", formattedCurrentDate)
    var maxDate2 = document.getElementById("start-date");
    maxDate2.setAttribute("max", formattedCurrentDate)

    // Event listener for Cogwheel menu
    document.getElementById("cogwheel-button").addEventListener("click", function() {
      setMenu(!menu.classList.contains("menu-active"));
    });

    // Search button, Apply button and Enter key: use the settings and search
    document.querySelector(".search-form").addEventListener("submit", function(event) {
      event.preventDefault();
      applySettings();
      showSettingsCount();
      closeMenu();
      runSearch(document.getElementById("by-tag").checked ? filterByTag : filterByName);
    });

    // Reset button: put the settings back to "any"
    document.getElementById("reset").addEventListener("click", resetSettings);

    // Clicking the title goes back to the first page
    document.getElementById("home-button").addEventListener("click", function() {
      pendingSearch = null;
      document.getElementById("search-bar").value = "";
      resetSettings();
      applySettings();
      showSettingsCount();
      closeMenu();
      clearResults();
      document.body.classList.add("home");
    });
  }

  // Put the settings in the menu back to "any"
  function resetSettings() {
    document.getElementById("language").value = "any";
    document.getElementById("length").value = "any";
    document.getElementById("start-date").value = "";
    document.getElementById("end-date").value = "";
    document.getElementById("matching-checkbox").checked = false;
  }

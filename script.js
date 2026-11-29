const DEFAULT = {
    teams: [
        { name: "TEAM A", players: [] },
        { name: "TEAM B", players: [] }
    ],
    runs: 0,
    wickets: 0,
    balls: 0,
    extras: 0,
    overs: 20,
    batting: 0,
    innings: 1,
    target: null,
    started: false,
    completed: false,
    inningsComplete: false,
    striker: "",
    nonStriker: "",
    bowler: "",
    previousBowler: "",
    dismissed: [],
    firstInnings: null,
    lastBalls: [],
    history: [],
    undoStack: []
};

let data;

try {
    const saved = JSON.parse(localStorage.getItem("criczonePro"));
    data = saved ? { ...structuredClone(DEFAULT), ...saved } : structuredClone(DEFAULT);
} catch {
    data = structuredClone(DEFAULT);
}

function save() {
    localStorage.setItem("criczonePro", JSON.stringify(data));
    render();
}

function showPage(id) {
    document.querySelectorAll(".page").forEach(page => {
        page.classList.remove("active");
    });

    document.getElementById(id).classList.add("active");
    render();
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, c => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[c]);
}


// TEAM MANAGEMENT

function saveTeams() {
    if (data.started) {
        alert("Finish the current match before changing team names.");
        return;
    }

    data.teams[0].name =
        document.getElementById("teamAName").value.trim() || "TEAM A";

    data.teams[1].name =
        document.getElementById("teamBName").value.trim() || "TEAM B";

    save();
    alert("Team names saved!");
}

function addPlayer(team) {
    if (data.started) {
        alert("Finish the current match before editing players.");
        return;
    }

    const input = document.getElementById(team === 0 ? "playerA" : "playerB");
    const name = input.value.trim();

    if (!name) {
        alert("Enter player name!");
        return;
    }

    const exists = data.teams[team].players.some(
        p => p.toLowerCase() === name.toLowerCase()
    );

    if (exists) {
        alert("This player already exists in this team.");
        return;
    }

    data.teams[team].players.push(name);
    input.value = "";

    save();
}

function editPlayer(team, index) {
    if (data.started) {
        alert("Finish the current match before editing players.");
        return;
    }

    const old = data.teams[team].players[index];
    const updated = prompt("Edit player name:", old);

    if (!updated || !updated.trim()) return;

    data.teams[team].players[index] = updated.trim();
    save();
}

function deletePlayer(team, index) {
    if (data.started) {
        alert("Finish the current match before deleting players.");
        return;
    }

    if (!confirm("Delete this player?")) return;

    data.teams[team].players.splice(index, 1);
    save();
}


// MATCH SETUP

function startMatch() {
    if (data.started && !data.completed) {
        alert("A match is already running. Finish it or start a new match.");
        return;
    }

    const overs = Number(document.getElementById("matchOvers").value);
    const batting = Number(document.getElementById("battingFirst").value);

    if (!Number.isInteger(overs) || overs < 1 || overs > 100) {
        alert("Enter valid overs between 1 and 100.");
        return;
    }

    if (data.teams[0].players.length < 2 ||
        data.teams[1].players.length < 2) {
        alert("Add at least 2 players to each team.");
        showPage("teams");
        return;
    }

    const firstPlayers = data.teams[batting].players;

    data.runs = 0;
    data.wickets = 0;
    data.balls = 0;
    data.extras = 0;
    data.overs = overs;
    data.batting = batting;
    data.innings = 1;
    data.target = null;
    data.started = true;
    data.completed = false;
    data.inningsComplete = false;
    data.striker = firstPlayers[0];
    data.nonStriker = firstPlayers[1];
    data.bowler = "";
    data.previousBowler = "";
    data.dismissed = [];
    data.firstInnings = null;
    data.lastBalls = [];
    data.undoStack = [];

    chooseBowler(true);

    save();
    showPage("dashboard");
}


// PLAYER HELPERS

function battingPlayers() {
    return data.teams[data.batting].players;
}

function bowlingPlayers() {
    return data.teams[1 - data.batting].players;
}

function chooseBowler(firstBowler = false) {
    const players = bowlingPlayers();

    let available = players.filter(p => p !== data.previousBowler);

    if (available.length === 0) {
        available = players;
    }

    if (available.length === 0) {
        alert("Add bowling team players first.");
        return;
    }

    const list = available.map((p, i) => `${i + 1}. ${p}`).join("\n");

    const selection = prompt(
        (firstBowler ? "Select Opening Bowler" : "Select New Over Bowler") +
        "\n\n" + list + "\n\nEnter player number:"
    );

    const index = Number(selection) - 1;

    if (!selection || !available[index]) {
        if (firstBowler) {
            data.bowler = available[0];
        } else {
            alert("Choose a valid bowler.");
            chooseBowler(false);
            return;
        }
    } else {
        data.bowler = available[index];
    }

    data.previousBowler = data.bowler;
}

function changeBatter() {
    if (!canScore()) return;

    const available = battingPlayers().filter(
        p => p !== data.striker &&
             p !== data.nonStriker &&
             !data.dismissed.includes(p)
    );

    if (available.length === 0) {
        alert("No available batter.");
        return;
    }

    const selection = prompt(
        "Select replacement striker:\n" +
        available.map((p, i) => `${i + 1}. ${p}`).join("\n")
    );

    const index = Number(selection) - 1;

    if (!selection || !available[index]) return;

    remember();
    data.striker = available[index];
    save();
}

function changeBowler() {
    if (!canScore()) return;

    const old = data.bowler;
    chooseBowler(false);

    if (data.bowler !== old) {
        remember();
        save();
    }
}


// UNDO

function remember() {
    data.undoStack.push(JSON.parse(JSON.stringify({
        runs: data.runs,
        wickets: data.wickets,
        balls: data.balls,
        extras: data.extras,
        striker: data.striker,
        nonStriker: data.nonStriker,
        bowler: data.bowler,
        previousBowler: data.previousBowler,
        dismissed: data.dismissed,
        lastBalls: data.lastBalls,
        inningsComplete: data.inningsComplete,
        completed: data.completed
    })));

    if (data.undoStack.length > 50) {
        data.undoStack.shift();
    }
}

function undo() {
    if (!data.undoStack.length) {
        alert("Nothing to undo!");
        return;
    }

    if (data.completed) {
        alert("Start a new match to continue.");
        return;
    }

    const previous = data.undoStack.pop();

    Object.assign(data, previous);

    save();
}


// SCORING

function canScore() {
    if (!data.started || data.completed || data.inningsComplete) {
        alert("No active innings. Start or continue a match.");
        return false;
    }

    if (data.wickets >= 10 || data.balls >= data.overs * 6) {
        alert("Innings completed!");
        return false;
    }

    if (!data.striker || !data.nonStriker || !data.bowler) {
        alert("Select the batting players and bowler first.");
        return false;
    }

    return true;
}

function addBall(value) {
    data.lastBalls.push(value);

    if (data.lastBalls.length > 12) {
        data.lastBalls.shift();
    }
}

function rotateStrike() {
    const temp = data.striker;
    data.striker = data.nonStriker;
    data.nonStriker = temp;
}

function score(run) {
    if (!canScore()) return;

    remember();

    data.runs += run;
    data.balls++;

    addBall(run === 0 ? "0" : String(run));

    if (run % 2 !== 0) {
        rotateStrike();
    }

    afterLegalBall();
}

function extra(type) {
    if (!canScore()) return;

    remember();

    data.runs++;
    data.extras++;

    const names = {
        wide: "Wd",
        noball: "Nb",
        bye: "B",
        legbye: "Lb"
    };

    addBall(names[type]);

    if (type === "wide" || type === "noball") {
        // One-run wide and no-ball do not count as legal balls.
    } else {
        data.balls++;
        rotateStrike();
    }

    save();

    if (data.balls >= data.overs * 6) {
        completeInnings();
    }
}

function afterLegalBall() {
    if (data.balls > 0 && data.balls % 6 === 0) {
        rotateStrike();

        if (data.balls >= data.overs * 6) {
            completeInnings();
            return;
        }

        data.previousBowler = data.bowler;
        data.bowler = "";

        save();

        alert("Over completed! Select the next bowler.");
        chooseBowler(false);

        save();
        return;
    }

    if (data.innings === 2 && data.target !== null &&
        data.runs >= data.target) {
        completeMatch();
        return;
    }

    if (data.wickets >= 10 ||
        data.balls >= data.overs * 6) {
        completeInnings();
        return;
    }

    save();
}


// WICKET

function wicket() {
    if (!canScore()) return;

    const outChoice = prompt(
        "Who is OUT?\n\n1. Striker: " + data.striker +
        "\n2. Non-Striker: " + data.nonStriker
    );

    if (outChoice !== "1" && outChoice !== "2") return;

    const outPlayer = outChoice === "1"
        ? data.striker
        : data.nonStriker;

    const remaining = battingPlayers().filter(
        p => p !== data.striker &&
             p !== data.nonStriker &&
             !data.dismissed.includes(p)
    );

    let newBatter = null;

    if (data.wickets < 9 && remaining.length > 0) {
        const selection = prompt(
            "Select New Batter:\n\n" +
            remaining.map((p, i) => `${i + 1}. ${p}`).join("\n")
        );

        const index = Number(selection) - 1;

        if (!selection || !remaining[index]) {
            alert("Select a valid new batter.");
            return;
        }

        newBatter = remaining[index];
    }

    remember();

    data.wickets++;
    data.balls++;
    data.dismissed.push(outPlayer);

    addBall("W");

    if (outChoice === "1") {
        data.striker = newBatter || "-";
    } else {
        data.nonStriker = newBatter || "-";
    }

    afterWicketBall();
}

function afterWicketBall() {
    if (data.balls % 6 === 0) {
        rotateStrike();

        if (data.balls >= data.overs * 6) {
            completeInnings();
            return;
        }

        data.previousBowler = data.bowler;
        data.bowler = "";

        save();

        if (data.wickets < 10) {
            alert("Over completed! Select the next bowler.");
            chooseBowler(false);
        }

        save();
        return;
    }

    if (data.wickets >= 10 ||
        data.balls >= data.overs * 6) {
        completeInnings();
        return;
    }

    if (data.innings === 2 && data.target !== null &&
        data.runs >= data.target) {
        completeMatch();
        return;
    }

    save();
}


// INNINGS AND RESULT

function completeInnings() {
    if (data.inningsComplete) return;

    data.inningsComplete = true;

    if (data.innings === 1) {
        data.firstInnings = {
            team: data.teams[data.batting].name,
            teamIndex: data.batting,
            runs: data.runs,
            wickets: data.wickets,
            balls: data.balls,
            overs: data.overs
        };

        alert(
            "First innings completed!\n" +
            data.firstInnings.team + ": " +
            data.runs + "/" + data.wickets
        );
    } else {
        completeMatch();
        return;
    }

    save();
}

function finishInnings() {
    if (!data.started || data.completed) {
        alert("No active match.");
        return;
    }

    if (data.innings === 1) {
        if (!data.inningsComplete) {
            if (!confirm("Finish the first innings now?")) return;
            completeInnings();
        }

        startSecondInnings();
    } else {
        if (!data.inningsComplete) {
            if (!confirm("Finish the second innings now?")) return;
            completeInnings();
        } else {
            completeMatch();
        }
    }
}

function startSecondInnings() {
    if (!data.firstInnings) return;

    data.innings = 2;
    data.batting = 1 - data.firstInnings.teamIndex;

    data.runs = 0;
    data.wickets = 0;
    data.balls = 0;
    data.extras = 0;

    data.striker = battingPlayers()[0];
    data.nonStriker = battingPlayers()[1];

    data.bowler = "";
    data.previousBowler = "";
    data.dismissed = [];
    data.lastBalls = [];
    data.inningsComplete = false;
    data.target = data.firstInnings.runs + 1;
    data.undoStack = [];

    alert("Second innings started! Target: " + data.target);

    chooseBowler(true);
    save();
    showPage("dashboard");
}

function completeMatch() {
    if (data.completed) return;

    data.completed = true;
    data.inningsComplete = true;
    data.started = false;

    const first = data.firstInnings;

    if (!first) {
        alert("First innings score is not available.");
        save();
        return;
    }

    const secondRuns = data.runs;
    const wicketsLeft = Math.max(
        0,
        data.teams[data.batting].players.length - 1 - data.wickets
    );

    let result;

    if (secondRuns >= data.target) {
        result = data.teams[data.batting].name +
            " won by " + wicketsLeft + " wickets";
    } else if (secondRuns < first.runs) {
        result = first.team + " won by " +
            (first.runs - secondRuns) + " runs";
    } else {
        result = "Match Tied";
    }

    data.lastResult = result;

    const record = {
        teams: data.teams[0].name + " vs " + data.teams[1].name,
        first: first.team + " " + first.runs + "/" + first.wickets,
        second: data.teams[data.batting].name + " " +
            secondRuns + "/" + data.wickets,
        result: result,
        date: new Date().toLocaleString()
    };

    data.history.unshift(record);
    data.history = data.history.slice(0, 30);

    save();

    alert("🏆 " + result);
    showPage("history");
}

function finishMatch() {
    if (!data.started && !data.completed) {
        alert("No active match.");
        return;
    }

    if (data.completed) {
        alert(data.lastResult || "Match completed.");
        return;
    }

    if (data.innings === 1) {
        if (!confirm("Finish match without second innings?")) return;

        data.completed = true;
        data.started = false;
        data.inningsComplete = true;

        const record = {
            teams: data.teams[0].name + " vs " + data.teams[1].name,
            first: data.teams[data.batting].name + " " +
                data.runs + "/" + data.wickets,
            second: "Not played",
            result: "Match stopped after first innings",
            date: new Date().toLocaleString()
        };

        data.history.unshift(record);
        data.history = data.history.slice(0, 30);

        save();
        showPage("history");
        return;
    }

    if (!confirm("Finish this match now?")) return;

    completeMatch();
}


// NEW MATCH AND HISTORY

function newMatch() {
    if (!confirm("Start a new match? Current match progress will be reset.")) {
        return;
    }

    data.runs = 0;
    data.wickets = 0;
    data.balls = 0;
    data.extras = 0;
    data.innings = 1;
    data.target = null;
    data.started = false;
    data.completed = false;
    data.inningsComplete = false;
    data.striker = "";
    data.nonStriker = "";
    data.bowler = "";
    data.previousBowler = "";
    data.dismissed = [];
    data.firstInnings = null;
    data.lastBalls = [];
    data.undoStack = [];

    save();
    showPage("teams");
}

function clearHistory() {
    if (!confirm("Delete all saved match history?")) return;

    data.history = [];
    save();
}


// RENDER

function render() {
    const element = id => document.getElementById(id);

    if (!element("runs")) return;

    element("runs").textContent = data.runs;
    element("wickets").textContent = data.wickets;

    const overText =
        Math.floor(data.balls / 6) + "." + (data.balls % 6);

    element("overs").textContent = overText;
    element("currentOver").textContent = overText;
    element("limit").textContent = data.overs;
    element("extras").textContent = data.extras;

    const rate = data.balls > 0
        ? (data.runs / (data.balls / 6)).toFixed(2)
        : "0.00";

    element("runRate").textContent = rate;

    element("battingTeam").textContent =
        data.teams[data.batting].name;

    element("strikerName").textContent = data.striker || "-";
    element("nonStrikerName").textContent = data.nonStriker || "-";
    element("bowlerName").textContent = data.bowler || "-";

    element("inningsLabel").textContent =
        data.completed ? "MATCH COMPLETED" :
        data.started ? "● LIVE MATCH" : "MATCH CENTER";

    element("status").textContent =
        data.completed ? "● COMPLETED" :
        data.started ? "● LIVE MATCH" : "● READY";

    if (data.innings === 2 && data.target !== null) {
        element("targetInfo").textContent =
            "TARGET: " + data.target +
            " | NEED: " + Math.max(0, data.target - data.runs) + " RUNS";
    } else {
        element("targetInfo").textContent =
            data.started ? "FIRST INNINGS" : "Create a match to begin.";
    }

    element("lastBall").textContent =
        data.lastBalls.length
            ? data.lastBalls[data.lastBalls.length - 1]
            : "-";

    element("firstInningsScore").textContent =
        data.firstInnings
            ? data.firstInnings.team + " " +
              data.firstInnings.runs + "/" + data.firstInnings.wickets
            : "-";

    element("teamAName").value = data.teams[0].name;
    element("teamBName").value = data.teams[1].name;

    [0, 1].forEach(team => {
        const list = element(team === 0 ? "listA" : "listB");

        list.innerHTML = data.teams[team].players.map((p, i) => `
            <div class="player">
                <span>${i + 1}. ${escapeHTML(p)}</span>
                <div>
                    <button onclick="editPlayer(${team},${i})">EDIT</button>
                    <button class="danger" onclick="deletePlayer(${team},${i})">DELETE</button>
                </div>
            </div>
        `).join("");

        if (!data.teams[team].players.length) {
            list.innerHTML = '<p class="hint">No players added yet.</p>';
        }
    });

    element("lastBalls").innerHTML =
        data.lastBalls.length
            ? data.lastBalls.map(b =>
                `<span class="ball">${escapeHTML(b)}</span>`
              ).join("")
            : "No balls yet";

    element("historyList").innerHTML =
        data.history.length
            ? data.history.map(h => `
                <div>
                    <strong>${escapeHTML(h.teams)}</strong><br>
                    ${escapeHTML(h.first)}<br>
                    ${escapeHTML(h.second)}<br>
                    <strong>${escapeHTML(h.result)}</strong><br>
                    <small>${escapeHTML(h.date)}</small>
                </div>
            `).join("")
            : "No matches saved.";
}

render();
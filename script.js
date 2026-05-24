/* =========================================================================
   Calculator script
   -------------------------------------------------------------------------
   How the calculator thinks (classic "state machine" approach):

     We remember three things at all times:
       displayValue      - what the user currently sees on the screen
       firstOperand      - the number saved before the user pressed +, -, *, /
       pendingOperator   - the operator the user picked (or null)

     When the user presses a NUMBER:
       - If they just pressed an operator or "=" we start a fresh number,
         otherwise we append the digit to whatever is already on screen.

     When the user presses an OPERATOR:
       - If there is already a pending operator AND a first operand,
         we compute the result first (so 2 + 3 + 4 works step by step).
       - We then save the current number and remember the new operator.

     When the user presses "=":
       - We combine firstOperand and the current number using the
         pendingOperator, then show the result.

     This mirrors how a real physical calculator behaves — one operation
     at a time, no operator precedence to worry about.
   ========================================================================= */

(function () {
  "use strict";

  /* ---------- DOM references ---------- */
  const display = document.getElementById("display");
  const buttons = document.querySelector(".calculator__buttons");

  /* ---------- State ----------
     Keeping all the state in one object makes it easy to see at a glance
     what the calculator "knows" right now. */
  const state = {
    displayValue:    "0",
    firstOperand:    null,    // the number entered before an operator
    pendingOperator: null,    // "+", "-", "*", "/", or null
    waitingForNewNumber: false, // true right after pressing an operator or "="
  };

  /* ---------- Display helpers ---------- */

  function render() {
    display.textContent = state.displayValue;
    display.classList.remove("calculator__display--error");
  }

  function showError(message) {
    display.textContent = message;
    display.classList.add("calculator__display--error");
    // The next button press should start fresh.
    resetState();
    state.displayValue = "0"; // so future renders work, even though we just wrote an error message
  }

  /**
   * Format a number for display:
   *  - Strip trailing zeros: "5.0" -> "5".
   *  - Use exponential notation for very big / very small numbers,
   *    so the display never overflows.
   */
  function formatNumber(value) {
    if (!Number.isFinite(value)) return "Error";
    const abs = Math.abs(value);
    if (abs !== 0 && (abs >= 1e12 || abs < 1e-6)) {
      return value.toExponential(6);
    }
    // Number() -> String() drops trailing zeros automatically.
    return String(Number(value.toPrecision(12)));
  }

  /* ---------- Button actions ---------- */

  function inputDigit(digit) {
    if (state.waitingForNewNumber) {
      state.displayValue = digit;
      state.waitingForNewNumber = false;
    } else {
      // Replace the leading "0" instead of producing "07".
      state.displayValue = state.displayValue === "0"
        ? digit
        : state.displayValue + digit;
    }
    render();
  }

  function inputDecimal() {
    if (state.waitingForNewNumber) {
      // Start a new number that begins with "0." so the dot is never alone.
      state.displayValue = "0.";
      state.waitingForNewNumber = false;
      render();
      return;
    }
    // Only one decimal point per number.
    if (!state.displayValue.includes(".")) {
      state.displayValue += ".";
      render();
    }
  }

  function chooseOperator(nextOperator) {
    const currentNumber = parseFloat(state.displayValue);

    // If the user pressed an operator right after another operator,
    // just update the pending operator and keep the saved number.
    // Example: 5 + - 3 -> treat as 5 - 3.
    if (state.waitingForNewNumber && state.firstOperand !== null) {
      state.pendingOperator = nextOperator;
      return;
    }

    if (state.firstOperand === null || state.pendingOperator === null) {
      // Either the very first operator of a fresh calculation, or the user
      // pressed "=" earlier and is now starting a brand new chain — in both
      // cases the current number on screen is our new starting point.
      state.firstOperand = currentNumber;
    } else {
      // Chain: compute the previous step before starting the next one.
      const result = compute(state.firstOperand, currentNumber, state.pendingOperator);
      if (result === null) return; // compute() already showed an error
      state.firstOperand = result;
      state.displayValue = formatNumber(result);
      render();
    }

    state.pendingOperator = nextOperator;
    state.waitingForNewNumber = true;
  }

  function evaluate() {
    // Nothing to do if the user pressed "=" without an operator.
    if (state.pendingOperator === null || state.firstOperand === null) {
      return;
    }
    const currentNumber = parseFloat(state.displayValue);
    const result = compute(state.firstOperand, currentNumber, state.pendingOperator);
    if (result === null) return; // error already shown

    state.displayValue = formatNumber(result);
    // Save the result so the user can continue (e.g. press "+ 2 =").
    state.firstOperand = result;
    state.pendingOperator = null;
    state.waitingForNewNumber = true;
    render();
  }

  /**
   * Pure arithmetic. Returns the answer, or `null` after showing an
   * error message (so the caller can stop processing).
   */
  function compute(left, right, operator) {
    let result;
    switch (operator) {
      case "+": result = left + right; break;
      case "-": result = left - right; break;
      case "*": result = left * right; break;
      case "/":
        if (right === 0) { showError("Cannot divide by 0"); return null; }
        result = left / right;
        break;
      default:
        showError("Error"); return null;
    }
    if (!Number.isFinite(result)) {
      showError("Error");
      return null;
    }
    return result;
  }

  function clearAll() {
    resetState();
    render();
  }

  function resetState() {
    state.displayValue = "0";
    state.firstOperand = null;
    state.pendingOperator = null;
    state.waitingForNewNumber = false;
  }

  /* ---------- Event wiring ----------
     One delegated click listener handles every button. The button's
     data-attributes tell us what to do. */
  buttons.addEventListener("click", function (event) {
    const button = event.target.closest("button.btn");
    if (!button) return;

    const type  = button.dataset.type;
    const value = button.dataset.value;

    switch (type) {
      case "number":   inputDigit(value);    break;
      case "decimal":  inputDecimal();       break;
      case "operator": chooseOperator(value); break;
      case "equals":   evaluate();           break;
      case "clear":    clearAll();           break;
    }
  });

  /* ---------- First paint ---------- */
  render();
})();

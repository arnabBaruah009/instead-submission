export type RendererType =
  | 'TEXT'
  | 'TEXT_MULTILINE'
  | 'CHARACTER_GRID'
  | 'MASKED_TEXT'
  | 'CHECKBOX'
  | 'COMPUTED_CHECKBOX'
  | 'CURRENCY'
  | 'DATE';

/**
 * 1. Standard Single-Line Text
 * Used for names, addresses, and standard string inputs.
 */
export interface TextRenderer {
  type: 'TEXT';
  properties: {
    fontFamily: string;
    fontSize: number;
    alignment: 'LEFT' | 'CENTER' | 'RIGHT';
    transform?: 'UPPERCASE' | 'LOWERCASE' | 'NONE';
    overflowStrategy?: 'SCALE_DOWN' | 'TRUNCATE'; // How to handle text wider than the boundingBox
    rotation?: 90 | 180 | 270;
  };
}

/**
 * 2. Multi-Line Text
 * Used for "Supplemental Information" blocks or long descriptions that need to wrap.
 */
export interface TextMultilineRenderer {
  type: 'TEXT_MULTILINE';
  properties: {
    fontFamily: string;
    fontSize: number;
    alignment: 'LEFT' | 'CENTER' | 'RIGHT';
    lineHeight: number; // Space between wrapped lines
    maxLines?: number;  // Optional limit to prevent bleeding out of the box
    rotation?: 90 | 180 | 270;
  };
}

/**
 * 3. Separated Character Grids
 * Used for SSNs, Routing Numbers, or employer ID grids where each digit gets its own box.
 */
export interface CharacterGridRenderer {
  type: 'CHARACTER_GRID';
  properties: {
    fontFamily: string;
    fontSize: number;
    cellCount: number;
    cellWidthSpacing: number; // The exact pt distance between the start of one character and the next
    stripCharacters?: string; // Regex or string of characters to remove before printing (e.g., "-")
    rotation?: 90 | 180 | 270;
  };
}

/**
 * 4. Masked Text
 * Used for printing secure data on client copies (e.g., printing "***-**-1234" instead of a full SSN).
 */
export interface MaskedTextRenderer {
  type: 'MASKED_TEXT';
  properties: {
    fontFamily: string;
    fontSize: number;
    maskCharacter: string;     // Usually "*" or "X"
    unmaskedEndChars: number;  // e.g., 4 to leave the last 4 digits visible
    rotation?: 90 | 180 | 270;
  };
}

/**
 * 5. Standard Conditional Checkboxes
 * Used for direct 1-to-1 matching (e.g., If status === "SINGLE", print "X").
 */
export interface CheckboxRenderer {
  type: 'CHECKBOX';
  properties: {
    triggerValue: string | boolean | number;
    markCharacter: string; // Typically "X" or a checkmark unicode
    fontSize: number;
  };
}

/**
 * 6. Computed Conditional Checkboxes
 * Used for logic-based marks (e.g., Print "X" if dependents array length > 4).
 */
export interface ComputedCheckboxRenderer {
  type: 'COMPUTED_CHECKBOX';
  properties: {
    evaluationType: 'ARRAY_LENGTH' | 'NUMERIC_VALUE' | 'BOOLEAN_EXPRESSION';
    expression: string;
    operator: 'GREATER_THAN' | 'LESS_THAN' | 'EQUALS' | 'NOT_EQUALS' | 'EXISTS';
    thresholdValue: number | string | boolean;
    markCharacter: string;
    fontSize: number;
  };
}

/**
 * 7. Financial/Currency Numbers
 * Used for all tax math lines. Handles strict decimal formatting and negative numbers.
 */
export interface CurrencyRenderer {
  type: 'CURRENCY';
  properties: {
    fontFamily: string;
    fontSize: number;
    alignment: 'RIGHT' | 'LEFT';
    showDecimal: boolean;          // Forces .00 at the end of integers
    showCurrencySymbol: boolean;   // IRS forms pre-print the $; usually false
    printZeroAs?: string;          // IRS often prefers blanks over "0.00" on empty lines
    negativeFormat: 'MINUS_SIGN' | 'PARENTHESES'; // Tax forms often require (1,000) instead of -1000
    rotation?: 90 | 180 | 270;
  };
}

/**
 * 8. Formatted Dates
 * Transforms ISO strings or timestamps from the DB into strict regional print formats.
 */
export interface DateRenderer {
  type: 'DATE';
  properties: {
    fontFamily: string;
    fontSize: number;
    inputFormat: 'ISO' | 'YYYY-MM-DD' | 'TIMESTAMP';
    outputFormat: 'MM/DD/YYYY' | 'DD/MM/YYYY' | 'MM-DD-YYYY'; // IRS requires MM/DD/YYYY
    rotation?: 90 | 180 | 270;
  };
}
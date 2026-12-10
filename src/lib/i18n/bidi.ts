const LRI = '⁦'
const PDI = '⁩'

/** Holds `text` as one left-to-right unit inside right-to-left text, so a figure, a % or an amount keeps its written order. */
export const ltr = (text: string | number): string => `${LRI}${text}${PDI}`

/** The operator of basalt-ui.com, draw.basalt-ui.com, vault.basalt-ui.com, mail.basalt-ui.com and start.basalt-ui.com: the one file that holds operator data. Setting `address` makes `/imprint` print it. */
export interface Operator {
  /** The copyright holder the footer prints. */
  name: string;
  /** The one contact for the imprint and the privacy notice. */
  email: string;
  /** Absent while the owner discloses none: the imprint then renders nothing for it. */
  address?: { street: string; postcode: string; city: string; country: string };
}

export const OPERATOR: Operator = {
  name: "Johannes Krumm",
  email: "hello@jkrumm.com",
};

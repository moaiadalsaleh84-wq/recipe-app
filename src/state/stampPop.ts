/** The dinner just stamped: the Wall pops that stamp in once, when you land on it. */
let pending: string | null = null;
export const popStamp = (date: string) => {
  pending = date;
};
export const takeStampPop = () => {
  const d = pending;
  pending = null;
  return d;
};

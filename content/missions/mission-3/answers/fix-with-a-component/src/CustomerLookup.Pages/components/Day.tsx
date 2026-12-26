import * as React from "react";

/** A day such as "2015-10-28", without the time. */
export default function Day(props: { of: string | null }) {
  if (props.of === null) {
    return <em>Never</em>;
  }
  const [year, month, day] = props.of.split(/[- ]/);
  return <time dateTime={props.of}>{year}-{month}-{day}</time>;
}

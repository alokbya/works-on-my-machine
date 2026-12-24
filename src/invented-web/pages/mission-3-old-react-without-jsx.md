---
format: 1
address: nullterminated.example/log/react-tables
kind: blog
title: react tables without the funny html
author: vk
date: 2013-09-05
usefulness: outdated
foundBy:
  - React.createClass table
  - "Property 'createClass' does not exist on type 'typeof React'"
  - react without jsx
comments:
  - author: anon
    text: "2015 here. TypeScript: Property 'createClass' does not exist on type 'typeof React'. Same for React.DOM. was this ever real"
  - author: vk
    text: it was real for me
---
everybody is upset about this new library because it puts html in javascript. you do not have to. the html is optional. it compiles to functions, so i just write the functions.

table of hosts, one component per row:

```js
var Row = React.createClass({
  render: function () {
    return React.DOM.tr(null,
      React.DOM.td(null, this.props.host.name),
      React.DOM.td(null, this.props.host.uptime)
    );
  }
});
```

new column = new `td` line. order matters. that is the entire tutorial.

things people asked:

- *"is it readable"* no
- *"should i use the html version"* no. it will be gone in a year
- *"what if a value is null"* then the cell is empty. if you call something on it, everything is empty

i have eleven hosts and they are all up. i do not need a table. but now i have one

import React from "react";
import PropTypes from "prop-types";
import { splitMatches } from "../lib/search";

// Pinta un texto con lo buscado resaltado en <mark> (sin tildes ni
// mayúsculas: ver lib/search.js). <mark> es la etiqueta HTML para "texto
// resaltado": los lectores de pantalla pueden anunciarlo como tal.
// React escapa el texto, así que una nota con "<script>" se ve como texto.
export const Highlight = ({ text, query }) => {
  if (!query?.trim()) return text;
  return splitMatches(text, query).map((part, i) =>
    part.match ? (
      <mark key={i} className="tw:rounded-sm tw:bg-yellow-200 tw:px-0.5 tw:text-inherit tw:dark:bg-yellow-300/40">
        {part.text}
      </mark>
    ) : (
      <React.Fragment key={i}>{part.text}</React.Fragment>
    )
  );
};

Highlight.propTypes = {
  text: PropTypes.string,
  query: PropTypes.string,
};

export default Highlight;

import React, { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { AnimatePresence, motion } from "motion/react";
import { FiCheck, FiShare2 } from "react-icons/fi";
import { shareLink } from "../lib/share";
import { toast } from "./toast";
import { iconBtn } from "./styles";

// Botón de compartir de la nota. Tras copiar, el icono se convierte en un
// "check" durante 2 segundos y sale un aviso, para que se note que funcionó.
export const ShareButton = ({ title, url }) => {
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!done) return undefined;
    const timer = setTimeout(() => setDone(false), 2000);
    return () => clearTimeout(timer);
  }, [done]);

  const onClick = async () => {
    const result = await shareLink({ title, url });
    if (result === "copied") {
      setDone(true);
      toast.success("Enlace copiado. Ya puedes pegarlo donde quieras.");
    } else if (result === "shared") {
      setDone(true);
    } else if (result === "failed") {
      toast.error("No se pudo copiar el enlace.");
    }
  };

  return (
    <button type="button" onClick={onClick} aria-label={done ? "Enlace copiado" : "Compartir nota"} className={iconBtn}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={done ? "done" : "share"}
          initial={{ scale: 0.4, opacity: 0, rotate: -30 }}
          animate={{ scale: 1, opacity: 1, rotate: 0 }}
          exit={{ scale: 0.4, opacity: 0 }}
          transition={{ type: "spring", stiffness: 500, damping: 22 }}
          className="tw:flex"
          aria-hidden="true"
        >
          {done ? <FiCheck size={20} /> : <FiShare2 size={20} />}
        </motion.span>
      </AnimatePresence>
    </button>
  );
};

ShareButton.propTypes = {
  title: PropTypes.string,
  url: PropTypes.string.isRequired,
};

export default ShareButton;

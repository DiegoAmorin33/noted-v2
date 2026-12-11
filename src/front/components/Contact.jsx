import React from "react";
import { motion } from "motion/react";
import { FaGithub } from "react-icons/fa";
import { FiMail } from "react-icons/fi";
import { getNotePalette } from "../lib/notePalette";
import { focusRing, headingClass, pageClass } from "../ui/styles";

// El equipo que hizo Noted (proyecto final de 4Geeks). Cada persona es un
// post-it de un color distinto de la paleta de las notas.
const team = [
  { user: "efereda", email: "feredaeduardo@gmail.com", tag: "deportes" },
  { user: "SleepyDut", email: "diegoundreiner@gmail.com", tag: "culinario" },
  { user: "DiegoAmorin33", email: "amorinoficial33@gmail.com", tag: "salud mental" },
  { user: "pauloams99", email: "paulo@vlu.com.ve", tag: "relaciones amorosas" },
];

const TILTS = [-1.2, 0.8, -0.6, 1];

const linkClass = `tw:inline-flex tw:min-h-11 tw:items-center tw:gap-2 tw:rounded-lg tw:font-semibold tw:text-current tw:no-underline tw:break-all tw:hover:underline ${focusRing}`;

const Contact = () => (
  <main className={pageClass}>
    <div className="tw:mx-auto tw:max-w-5xl tw:px-4 tw:py-10">
      <h1 className={`${headingClass} tw:text-3xl tw:sm:text-4xl`}>Contacto</h1>
      <p className="tw:mt-2 tw:mb-8 tw:max-w-prose tw:text-gray-600 tw:dark:text-gray-300">
        Noted lo hicimos cuatro personas. Escríbenos o mira nuestro código en GitHub.
      </p>

      <ul className="tw:m-0 tw:grid tw:list-none tw:gap-6 tw:p-0 tw:sm:grid-cols-2">
        {team.map((person, i) => {
          const palette = getNotePalette([person.tag]);
          return (
            <motion.li
              key={person.user}
              initial={{ opacity: 0, y: 16, rotate: 0 }}
              animate={{ opacity: 1, y: 0, rotate: TILTS[i % TILTS.length] }}
              transition={{ delay: i * 0.06, type: "spring", stiffness: 260, damping: 22 }}
              whileHover={{ rotate: 0, y: -4 }}
              className={`tw:rounded-note tw:p-6 tw:shadow-md tw:dark:shadow-black/40 ${palette.paper} ${palette.ink}`}
            >
              <p className="tw:m-0 tw:mb-3 tw:font-display tw:text-xl tw:font-bold">@{person.user}</p>
              <a href={`https://github.com/${person.user}`} target="_blank" rel="noopener noreferrer" className={linkClass}>
                <FaGithub size={20} aria-hidden="true" /> github.com/{person.user}
              </a>
              <br />
              <a href={`mailto:${person.email}`} className={linkClass}>
                <FiMail size={20} aria-hidden="true" /> {person.email}
              </a>
            </motion.li>
          );
        })}
      </ul>
    </div>
  </main>
);

export default Contact;

/**
 * The logo of the emails: an 80×80 PNG, shown at 40×40 (mail clients do not show SVG). Sent inside each email, not
 * loaded from the site: clients block remote images, and loading one would tell the server who opened the email.
 */
export const LOGO_PNG = Buffer.from(
  [
    "iVBORw0KGgoAAAANSUhEUgAAAFAAAABQCAMAAAC5zwKfAAAA/1BMVEVcUS3cfEVlTD5RQz3Dt6fefUX///+ah3hgJCRURT7wak3ZkGNmV0///w",
    "A8PD64rJ2eZELbfUX/fz/Et6i/v3+9saD/qqqOXEGsaEGqf1WNWz7//6pWRkBXSEBOPzjbfEXEuKgAAABSRD5MPTfNwbDmgkdWR0D/f3/bfETE",
    "uKjdeD7OnXuekoV7bWT//3+DdWqZjICqqqpxU0PgfkTDt6eKW0GnZ0K8cEOxpZd/f3+jlolVVVX/AADEuaj/qlW/v78AAAAAAAAAAAAAAAAAAA",
    "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA+HiH+AAAAQHRSTlMfWu5naZIB/w6iCufxARby/8MEkgQr",
    "A758Bv8Dv2NE/v4A/v7+/v4Cvrn/////Av//A/7+y/7///0C/gMBMQMEjHzp5wAAArFJREFUeNrl2Glz2jAQBuA1R7hD0vS+5JUtAQ1NQK6pMd",
    "f//1eVVc5gzCI0+dC+H5hhxn5mZa0kDODLjFfvn0jpPb1d3RzdDi++3xxfUpjetBgcIy4qA3IqC3PLaXCMi4EfXhB/8A6/nAZXWPFD/6KEfuWw",
    "Rjior3IhZ8hDEQ7G61tlsT+Te+B0+iu08cLBfolwfYG6RJzmgCt8CO08/RRXOeANDmzBh1ywg5tHmKRDUtIk5yHut80aTGVAjExJYDuQnBQZtE",
    "mg4pIYrkhgLSCnRgL90U9iRrRJ8akbROhTwWvW3uuARTuqDZiMTqY27F4OpryoU1T3YlDplXKqk/XqqIVUcEZaKcFzDljPA29pK0UmeUM+3mBn",
    "iN83l6bPBUlyJqVb34mwKa/e4Ntrwwv7JuXfTElbUPNQkjyxPVNSLhv1tQh/h1vOZtAeDLjkZVNYBs4Qvpot9YoKdT/JBmSlZR+mPM6DxHYtDw",
    "OzgbdB1wiZp7+pOI4fW49WadU+x7HKitQiIGjujkVCCPbDMtnNEbvjslSvAzakYoI5iGBKlhGAx044Q8alT1BWEXMXdQsNJtx5gpXhg0NPix+h",
    "7xbsA3P5CDUGzHH+SVAIp6Bgk0nkEBS/9V4SR85A43Fe0Gtg4/GC5Qo2nnI05K1nPcvioEM2XolZz3Ks9jqEVF8xqPRhtt3OafUVgREzwFrc1R",
    "fZV8h3InG8xaCYbEXqeM9UuBPJ9Z1rm7WoyPWda+yNSJsPykrZExVzssFuxRLxNDu7lteiYs6OACMq8mlL2G3EJJ64PaSEEP/5ufza4L3bn3P3",
    "4LkFPWi6/UncBHRZovAQllh191pRxSXMe/OqcPPiI6oaA5x30GsJB2l52Jmb9+UeglftX5mqBxpav9E30Umau/8c5ss3y95V0cDc/EXwB511PV",
    "YDasaXAAAAAElFTkSuQmCC",
  ].join(""),
  "base64",
);

# Plan changes

- Verify the caller's JWT subject against the requested user before privileged reads or provider calls; subscription ownership must not rely on the request body.
- PIX failures forward only reviewed business notices, retaining their status; unexpected failures point to App support without provider details or WhatsApp promises.
export interface AdminSeedValues {
  name: string;
  email: string;
  password: string;
}

export function parseAdminSeedValues(
  environment: Record<string, string | undefined>,
): AdminSeedValues {
  const name = environment.ADMIN_SEED_NAME?.trim();
  const email = environment.ADMIN_SEED_EMAIL?.trim().toLowerCase();
  const password = environment.ADMIN_SEED_PASSWORD;
  const problems: string[] = [];

  if (!name || name.length < 2 || name.length > 120) {
    problems.push("ADMIN_SEED_NAME must contain 2 to 120 characters.");
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    problems.push("ADMIN_SEED_EMAIL must be a valid email address.");
  }
  if (!password) {
    problems.push("ADMIN_SEED_PASSWORD is required.");
  } else {
    const characterClasses = [
      /[a-z]/.test(password),
      /[A-Z]/.test(password),
      /\d/.test(password),
      /[^A-Za-z0-9]/.test(password),
    ].filter(Boolean).length;
    const isKnownWeakValue = /^(password|changeme|admin|gatherly)[\d!@#$%^&*_-]*$/i.test(
      password,
    );

    if (password.length < 16 || password.length > 256) {
      problems.push("ADMIN_SEED_PASSWORD must contain 16 to 256 characters.");
    }
    if (characterClasses < 3) {
      problems.push(
        "ADMIN_SEED_PASSWORD must use at least 3 of lowercase, uppercase, numbers, and symbols.",
      );
    }
    if (isKnownWeakValue) {
      problems.push("ADMIN_SEED_PASSWORD must not use a common or placeholder value.");
    }
    const emailName = email?.split("@")[0];
    if (
      emailName &&
      emailName.length >= 3 &&
      password.toLowerCase().includes(emailName)
    ) {
      problems.push("ADMIN_SEED_PASSWORD must not contain the administrator email name.");
    }
  }

  if (problems.length > 0) {
    throw new Error(`Invalid administrator seed values:\n- ${problems.join("\n- ")}`);
  }

  return {
    name: name!,
    email: email!,
    password: password!,
  };
}

CREATE TABLE users (
    user_id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    username VARCHAR(50) NOT NULL,

    UNIQUE(username)
);

CREATE TABLE logins (
    login_id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id INT REFERENCES users(user_id) NOT NULL,
    email VARCHAR(100),
    password VARCHAR(256),

    UNIQUE(email)
);

CREATE TABLE sessions (
    session_token VARCHAR(256) PRIMARY KEY,
    user_id INT REFERENCES users(user_id) NOT NULL,
    expiration_timestamp TIMESTAMP NOT NULL
);

CREATE TABLE spaces (
    space_id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(100) NOT NULL
);

CREATE TABLE messages (
    message_id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    space_id INT REFERENCES spaces(space_id) NOT NULL,
    author_id INT REFERENCES users(user_id) NOT NULL,
    content VARCHAR(4000),
    creation_timestamp TIMESTAMP
);

CREATE TABLE files (
    file_id INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    uploader_id INT REFERENCES users(user_id),
    file_name VARCHAR(512) NOT NULL,
    file_url VARCHAR(2048) NOT NULL
);

CREATE TABLE message_files (
    file_id INT REFERENCES files(file_id),
    message_id INT REFERENCES messages(message_id),

    PRIMARY KEY(file_id, message_id)
);

CREATE TABLE space_members (
    space_id INT REFERENCES spaces(space_id),
    user_id INT REFERENCES users(user_id),
    is_admin BOOLEAN DEFAULT FALSE,

    PRIMARY KEY (space_id, user_id)
);

CREATE TABLE invite_codes (
    invite_code VARCHAR(8) PRIMARY KEY,
    space_id INT REFERENCES spaces(space_id) NOT NULL
);
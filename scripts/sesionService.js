
function getToken(){
    const token = localStorage.getItem("token");
    return token;
}

function saveToken(token){
    localStorage.setItem("token", token);
}

function getUser(){
    const user = localStorage.getItem("user");
    return user ? JSON.parse(user) : null;
}

function saveUser(user){
    localStorage.setItem("user", JSON.stringify(user));
}

function logout(){
    localStorage.removeItem("token");
    localStorage.removeItem("user");
}

export {
    getToken,
    saveToken,
    getUser,
    saveUser,
    logout
}


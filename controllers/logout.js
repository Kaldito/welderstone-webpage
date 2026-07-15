module.exports = (req, res, next) => {
    req.logout(function (err) {
        if (err) return next(err);
        return res.redirect('/');
    });
};

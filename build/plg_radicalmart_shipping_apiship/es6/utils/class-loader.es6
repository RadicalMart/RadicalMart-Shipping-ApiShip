export const ClassLoaderUtil = {
	/**
	 * Initializes class instances for all provided elements.
	 *
	 * @param {NodeListOf<HTMLElement>|NodeList<HTMLElement>|ArrayLike<HTMLElement>|HTMLElement[]} elements Collection of target elements.
	 * @param {Function} ClassObject Class constructor used for initialization.
	 * @param {boolean} reload Recreates instances even if already initialized.
	 * @returns {Array<{target: HTMLElement, instance: object}>} Initialized target-instance pairs.
	 */
	toElements(elements, ClassObject, reload = false) {
		if (!elements || typeof ClassObject !== 'function') {
			return [];
		}

		let result = [];

		elements.forEach((element) => {
			let initialized = this.toElement(element, ClassObject, reload);

			if (initialized) {
				result.push(initialized);
			}
		});

		return result;
	},

	/**
	 * Initializes a class instance for a single element.
	 *
	 * @param {HTMLElement|null} element Target element for initialization.
	 * @param {Function} ClassObject Class constructor used for initialization.
	 * @param {boolean} reload Recreates instance even if already initialized.
	 * @returns {{target: HTMLElement, instance: object}|null} Initialized target-instance pair or null on invalid input.
	 */
	toElement(element, ClassObject, reload = false) {
		if (!element || typeof ClassObject !== 'function') {
			return null;
		}

		let key = ClassObject.name,
			current = element[key],
			instance = null;

		if (!reload && current && current.__instance instanceof ClassObject) {
			instance = current.__instance;
		} else {
			instance = new ClassObject(element);
			element[key] = this.makeLegacyCallable(key, instance);
		}

		return {
			target: element,
			instance: instance,
		};
	},

	/**
	 * Initializes a singleton instance on the global window object.
	 *
	 * @param {Function} ClassObject Class constructor used for initialization.
	 * @param {boolean} reload Recreates instance even if already initialized.
	 * @returns {object|null} Initialized singleton instance or null on invalid input.
	 */
	toWindow(ClassObject, reload = false) {
		if (typeof ClassObject !== 'function') {
			return null;
		}

		let key = ClassObject.name,
			current = window[key];

		if (!reload && current && current.__instance instanceof ClassObject) {
			return current.__instance;
		}

		let instance = new ClassObject();
		window[key] = this.makeLegacyCallable(key, instance);

		return instance;
	},

	/**
	 * Creates a callable legacy wrapper for backward compatibility.
	 *
	 * The wrapper supports deprecated calls like ClassName().method() while exposing
	 * direct access like ClassName.method(). A warning is shown on the first legacy call.
	 *
	 * @param {string} name Public class or instance name used in warnings.
	 * @param {object} instance Initialized class instance.
	 * @returns {Function} Wrapped callable object with bound instance methods.
	 */
	makeLegacyCallable(name, instance) {
		let warned = false;

		let wrapper = function () {
			if (!warned) {
				console.warn(Error(name + '() is deprecated. Use ' + name + '.method() instead.'));
				warned = true;
			}

			return instance;
		};

		Object.getOwnPropertyNames(Object.getPrototypeOf(instance)).forEach((method) => {
			if (method === 'constructor') {
				return;
			}

			if (typeof instance[method] !== 'function') {
				return;
			}

			wrapper[method] = instance[method].bind(instance);
		});

		wrapper.__instance = instance;

		return wrapper;
	},

	/**
	 * Returns an already initialized class instance from the provided container.
	 *
	 * @param {string} className Public class name / key used during initialization.
	 * @param {object|HTMLElement} [container=window] Container where the legacy callable is stored.
	 *
	 * @returns {object|null} Stored class instance or null if it was not found.
	 */
	getInstance(className, container = window) {
		if (!container || !className || !container[className]) {
			return null;
		}

		let current = container[className];

		if (current.__instance) {
			return current.__instance;
		}

		return null;
	}
}
/*
 * @package     RadicalMart Shipping ApiShip Plugin
 * @subpackage  plg_radicalmart_shipping_apiship
 * @version     __DEPLOY_VERSION__
 * @author      RadicalMart Team - radicalmart.ru
 * @copyright   Copyright (c) 2026 RadicalMart. All rights reserved.
 * @license     GNU/GPL license: https://www.gnu.org/copyleft/gpl.html
 * @link        https://radicalmart.ru/
 */

"use strict";

import JoomlaAjax from "../utils/joomla-ajax.es6";
import MessagesService from "../utils/messages.es6";
import {ClassLoaderUtil} from "../utils/class-loader.es6";
import {ElementsUtil} from "../utils/elements.es6";
import {EventsUtil} from "../utils/events.es6";

class RadicalMartShippingApiShipFieldPointsFiles {
	initialize = false;

	initialization(el_container) {
		if (this.initialize) {
			return;
		}

		this.attribute = 'radicalmart-shipping-apiship-field-points-files';
		this.el_container = el_container;
		this.shipping = parseInt(el_container.getAttribute('data-shipping'), 10);
		this.messages = new MessagesService({
			prefix: 'ApiShip',
			owner: this,
			error: ElementsUtil.getElementByAttribute(this.attribute, 'error', el_container),
			loading: ElementsUtil.getElementByAttribute(this.attribute, 'loading', el_container)
		});

		let options = Joomla.getOptions('plg_radicalmart_shipping_apiship.field.points.files');
		if (!this.shipping || !options?.controller) {
			return;
		}

		try {
			this.ajax = new JoomlaAjax(options.controller);
			this.el_result = ElementsUtil.getElementByAttribute(this.attribute, 'result', el_container);
			this.el_button = ElementsUtil.getElementByAttribute(this.attribute, 'reset', el_container);
			if (this.el_button) {
				this.el_button.addEventListener('click', (event) => {
					event.preventDefault();
					this.resetCache().then();
				});
			}

			this.initialize = true;
			EventsUtil.triggerCustomEvent('onRadicalMartShippingApiShipFieldPointsFilesAfterInitialization',
				{instance: this}, el_container, this.constructor.name);
		} catch (error) {
			this.messages.error(error);
		}
	}

	async resetCache() {
		this.messages.clean();
		this.messages.loading();
		if (this.el_result) {
			this.el_result.innerHTML = '';
		}
		if (this.el_button) {
			this.el_button.setAttribute('disabled', '');
		}

		try {
			await this.ajax.sendAjax('PointsFilesRemoveData', {shipping: this.shipping});
			await this.createCache();
		} catch (error) {
			this.messages.error(error);
		} finally {
			this.messages.loading(false);
			if (this.el_button) {
				this.el_button.removeAttribute('disabled');
			}
		}
	}

	async createCache() {
		let data = {shipping: this.shipping, offset: 0, action: 'start'};
		/** @type {{offsets: number[], total_files: number, total_points: number}} */
		let totals = await this.ajax.sendAjax('PointsFilesCreateCache', data);
		if (!totals.offsets || totals.offsets.length === 0) {
			return;
		}

		let results = await Promise.allSettled(totals.offsets.map((offset) => {
				return this.ajax.sendAjax('PointsFilesCreateCache', {...data, action: 'advise', offset});
			})),
			failed = results.filter((result) => result.status === 'rejected'),
			successful = results.filter((result) => result.status === 'fulfilled');

		if (failed.length > 0) {
			this.messages.error(failed.map((result) => result.reason.message).join('\n'));
		}
		if (successful.length === 0) {
			return;
		}

		/** @type {string} */
		let message = await this.ajax.sendAjax('PointsFilesCreateCache', {...data, action: 'final'});
		if (this.el_result) {
			this.el_result.innerHTML = message;
		}
	}
}

// Loader
document.addEventListener('DOMContentLoaded', () => {
	ClassLoaderUtil.toElements(
		ElementsUtil.getElementsByAttribute('radicalmart-shipping-apiship-field-points-files', 'container'),
		RadicalMartShippingApiShipFieldPointsFiles
	).forEach((item) => {
		item.instance.initialization(item.target);
	});
});
